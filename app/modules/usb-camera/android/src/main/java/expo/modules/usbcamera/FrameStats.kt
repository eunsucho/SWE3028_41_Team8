package expo.modules.usbcamera

/**
 * 미리보기 한 프레임의 선명도·밝기. 앱 품질 검사(src/analysis/quality.ts)와 같은 방식:
 * 가로 약 320으로 줄인 회색조에서 라플라시안 분산(= 선명도), 평균 밝기(0~1).
 * 자동 촬영 판단은 JS(src/capture/autoCapture.ts)에서 한다.
 */
internal object FrameStats {
  private const val TARGET_WIDTH = 320

  data class Result(val sharpness: Double, val brightness: Double)

  /** y: NV21 프레임 앞쪽의 밝기(Y) 평면, w×h 바이트 */
  fun measure(y: ByteArray, w: Int, h: Int): Result {
    val step = maxOf(1, w / TARGET_WIDTH)
    val sw = w / step
    val sh = h / step
    if (sw < 3 || sh < 3) return Result(0.0, 0.0)
    val g = FloatArray(sw * sh)
    val area = (step * step).toFloat()
    var total = 0.0
    for (sy in 0 until sh) {
      for (sx in 0 until sw) {
        var s = 0
        for (dy in 0 until step) {
          val row = (sy * step + dy) * w + sx * step
          for (dx in 0 until step) s += y[row + dx].toInt() and 0xFF
        }
        val v = s / area
        g[sy * sw + sx] = v
        total += v
      }
    }
    var n = 0
    var mean = 0.0
    var m2 = 0.0
    for (yy in 1 until sh - 1) {
      for (xx in 1 until sw - 1) {
        val i = yy * sw + xx
        val lap = (-4f * g[i] + g[i - sw] + g[i + sw] + g[i - 1] + g[i + 1]).toDouble()
        n++
        val d = lap - mean
        mean += d / n
        m2 += d * (lap - mean)
      }
    }
    return Result(if (n > 0) m2 / n else 0.0, total / (sw * sh) / 255.0)
  }
}
