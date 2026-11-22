package expo.modules.usbcamera

import android.content.Context
import android.graphics.SurfaceTexture
import android.hardware.usb.UsbDevice
import android.net.Uri
import android.os.SystemClock
import android.view.TextureView
import com.herohan.uvcapp.CameraHelper
import com.herohan.uvcapp.ICameraHelper
import com.herohan.uvcapp.IImageCapture
import com.serenegiant.usb.Size
import com.serenegiant.usb.UVCCamera
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.io.File
import java.nio.ByteBuffer
import java.util.UUID

/**
 * USB(UVC) 카메라 실시간 화면. 화면에 붙으면 꽂혀 있는 카메라를 찾아 USB 권한을 묻고 연다.
 * 상태는 onStatus로 알린다: searching → permission → streaming / denied / detached / closed
 * 화면이 나오는 동안 0.15초마다 onFrameStats(선명도·밝기), 현미경의 Snap 버튼을 누르면 onSnapButton
 */
class UsbCameraView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onStatus by EventDispatcher()
  private val onError by EventDispatcher()
  private val onFrameStats by EventDispatcher()
  private val onSnapButton by EventDispatcher()

  @Volatile private var lastStatsAt = 0L
  private var luma: ByteArray? = null

  private val textureView = TextureView(context)
  private var helper: ICameraHelper? = null
  private var texture: SurfaceTexture? = null
  private var cameraOpen = false
  private var surfaceAdded = false
  private var previewWidth = 0
  private var previewHeight = 0

  init {
    clipChildren = true
    textureView.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
      override fun onSurfaceTextureAvailable(st: SurfaceTexture, w: Int, h: Int) {
        texture = st
        attachSurface()
      }

      override fun onSurfaceTextureSizeChanged(st: SurfaceTexture, w: Int, h: Int) {}

      override fun onSurfaceTextureDestroyed(st: SurfaceTexture): Boolean {
        detachSurface()
        texture = null
        return true
      }

      override fun onSurfaceTextureUpdated(st: SurfaceTexture) {}
    }
    addView(textureView)
  }

  // ---- 수명 ----

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    start()
  }

  override fun onDetachedFromWindow() {
    release()
    super.onDetachedFromWindow()
  }

  private fun start() {
    if (helper != null) return
    emitStatus("searching")
    try {
      helper = CameraHelper().also { it.setStateCallback(callback) }
    } catch (e: Exception) {
      onError(mapOf("message" to (e.message ?: "USB 카메라를 시작하지 못했어요")))
    }
  }

  fun release() {
    val h = helper ?: return
    detachSurface()
    helper = null
    cameraOpen = false
    try {
      h.release()
    } catch (_: Exception) {
    }
  }

  // ---- 카메라 상태 (CameraHelper가 메인 스레드에서 부른다) ----

  private val callback = object : ICameraHelper.StateCallback {
    override fun onAttach(device: UsbDevice) {
      if (!UsbCameraModule.isVideoDevice(device)) return
      emitStatus("permission", device)
      helper?.selectDevice(device) // 처음 꽂으면 시스템이 USB 사용 허락 창을 띄운다
    }

    override fun onDeviceOpen(device: UsbDevice, isFirstOpen: Boolean) {
      helper?.openCamera()
    }

    override fun onCameraOpen(device: UsbDevice) {
      val h = helper ?: return
      pickBestSize(h.supportedSizeList)?.let { h.setPreviewSize(it) }
      h.startPreview()
      h.previewSize?.let {
        previewWidth = it.width
        previewHeight = it.height
      }
      cameraOpen = true
      attachSurface()
      layoutPreview(width, height)
      h.setFrameCallback({ frame -> onFrame(frame) }, UVCCamera.PIXEL_FORMAT_NV21)
      // 현미경 몸통의 Snap 버튼 (UVC 버튼 신호를 보내는 기기만. 안 보내는 기기도 많다)
      h.setButtonCallback { button, state ->
        if (state == 1) post { onSnapButton(mapOf<String, Any>("button" to button)) }
      }
      emitStatus("streaming", device)
    }

    override fun onCameraClose(device: UsbDevice) {
      detachSurface()
      cameraOpen = false
      emitStatus("closed", device)
    }

    override fun onDeviceClose(device: UsbDevice) {}

    override fun onDetach(device: UsbDevice) {
      detachSurface()
      cameraOpen = false
      emitStatus("detached", device)
    }

    override fun onCancel(device: UsbDevice) {
      emitStatus("denied", device)
    }
  }

  /** 카메라 스레드에서 프레임마다 불린다. 0.15초에 한 번만 선명도를 재서 JS로 보낸다 */
  private fun onFrame(frame: ByteBuffer) {
    val now = SystemClock.uptimeMillis()
    if (now - lastStatsAt < STATS_INTERVAL_MS) return
    lastStatsAt = now
    val w = previewWidth
    val h = previewHeight
    val n = w * h
    if (n <= 0) return
    val buf = frame.duplicate()
    buf.position(0)
    if (buf.remaining() < n) return
    val y = luma?.takeIf { it.size == n } ?: ByteArray(n).also { luma = it }
    buf.get(y, 0, n)
    val stats = FrameStats.measure(y, w, h)
    post {
      onFrameStats(mapOf<String, Any>("sharpness" to stats.sharpness, "brightness" to stats.brightness))
    }
  }

  /** 1080p 이하에서 가장 큰 MJPEG 크기 (현미경 카메라는 보통 MJPEG가 더 크고 빠르다) */
  private fun pickBestSize(sizes: List<Size>?): Size? {
    val fits = sizes.orEmpty().filter { it.width * it.height <= 1920 * 1080 }
    val mjpeg = fits.filter { it.type == UVCCamera.UVC_VS_FRAME_MJPEG }
    return (mjpeg.ifEmpty { fits }).maxByOrNull { it.width * it.height }
  }

  private fun attachSurface() {
    val h = helper ?: return
    val st = texture ?: return
    if (!cameraOpen || surfaceAdded) return
    h.addSurface(st, false)
    surfaceAdded = true
  }

  private fun detachSurface() {
    if (!surfaceAdded) return
    texture?.let { helper?.removeSurface(it) }
    surfaceAdded = false
  }

  // ---- 화면 배치: 카메라 비율을 지키며 뷰를 꽉 채운다 (넘치는 부분은 잘림) ----

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    layoutPreview(right - left, bottom - top)
  }

  private fun layoutPreview(w: Int, h: Int) {
    if (w <= 0 || h <= 0) return
    var cw = w
    var ch = h
    if (previewWidth > 0 && previewHeight > 0) {
      val scale = maxOf(w.toFloat() / previewWidth, h.toFloat() / previewHeight)
      cw = Math.round(previewWidth * scale)
      ch = Math.round(previewHeight * scale)
    }
    val l = (w - cw) / 2
    val t = (h - ch) / 2
    textureView.measure(
      MeasureSpec.makeMeasureSpec(cw, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(ch, MeasureSpec.EXACTLY)
    )
    textureView.layout(l, t, l + cw, t + ch)
  }

  // ---- 촬영 ----

  fun takePicture(promise: Promise) {
    val h = helper
    if (h == null || !cameraOpen) {
      promise.reject("E_USB_NOT_READY", "USB 카메라가 아직 준비되지 않았어요", null)
      return
    }
    val dir = File(context.cacheDir, "usb-camera").apply { mkdirs() }
    val file = File(dir, "${UUID.randomUUID()}.jpg")
    val options = IImageCapture.OutputFileOptions.Builder(file).build()
    h.takePicture(options, object : IImageCapture.OnImageCaptureCallback {
      override fun onImageSaved(outputFileResults: IImageCapture.OutputFileResults) {
        promise.resolve(
          mapOf(
            "uri" to Uri.fromFile(file).toString(),
            "width" to previewWidth,
            "height" to previewHeight,
          )
        )
      }

      override fun onError(imageCaptureError: Int, message: String, cause: Throwable?) {
        promise.reject("E_USB_CAPTURE", message, cause)
      }
    })
  }

  private fun emitStatus(status: String, device: UsbDevice? = null) {
    onStatus(
      mapOf<String, Any>(
        "status" to status,
        "name" to (device?.let { it.productName ?: it.deviceName } ?: ""),
        "width" to previewWidth,
        "height" to previewHeight,
      )
    )
  }

  companion object {
    private const val STATS_INTERVAL_MS = 150L
  }
}
