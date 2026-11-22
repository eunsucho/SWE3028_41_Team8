package expo.modules.usbcamera

import android.content.Context
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class UsbCameraModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UsbCamera")

    // 지금 꽂혀 있는 UVC 카메라 목록. 앱 화면이 1~2초마다 불러 연결·분리를 알아챈다
    // (USB 연결 브로드캐스트는 액티비티로만 오는 기기가 있어서 목록을 직접 본다)
    Function("getDevices") {
      val usb = appContext.reactContext?.getSystemService(Context.USB_SERVICE) as? UsbManager
        ?: return@Function emptyList<Map<String, Any?>>()
      usb.deviceList.values.filter(::isVideoDevice).map { d ->
        mapOf(
          "name" to (d.productName ?: d.deviceName),
          "vendorId" to d.vendorId,
          "productId" to d.productId,
        )
      }
    }

    View(UsbCameraView::class) {
      Events("onStatus", "onError", "onFrameStats", "onSnapButton")

      AsyncFunction("takePicture") { view: UsbCameraView, promise: Promise ->
        view.takePicture(promise)
      }

      OnViewDestroys { view: UsbCameraView ->
        view.release()
      }
    }
  }

  companion object {
    /** 비디오 클래스(UVC) 인터페이스가 하나라도 있으면 카메라로 본다 */
    fun isVideoDevice(device: UsbDevice): Boolean {
      if (device.deviceClass == UsbConstants.USB_CLASS_VIDEO) return true
      for (i in 0 until device.interfaceCount) {
        if (device.getInterface(i).interfaceClass == UsbConstants.USB_CLASS_VIDEO) return true
      }
      return false
    }
  }
}
