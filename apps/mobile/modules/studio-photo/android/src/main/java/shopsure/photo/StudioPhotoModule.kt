package shopsure.photo

import android.graphics.*
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.concurrent.TimeUnit

class StudioPhotoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StudioPhoto")
    AsyncFunction("sample") { uri: String, x: Double, y: Double ->
      val cache = requireNotNull(appContext.reactContext).cacheDir
      val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
      require(file.toPath().startsWith(cache.canonicalFile.toPath()))
      val image = requireNotNull(BitmapFactory.decodeFile(file.path))
      val px = (x * image.width).toInt().coerceIn(0,image.width-1)
      val py = (y * image.height).toInt().coerceIn(0,image.height-1)
      val pixels = mutableListOf<Int>()
      for (i in maxOf(0,px-3)..minOf(image.width-1,px+3)) {
        for (j in maxOf(0,py-3)..minOf(image.height-1,py+3)) {
          val pixel = image.getPixel(i,j)
          if (Color.alpha(pixel) > 240) pixels.add(pixel)
        }
      }
      image.recycle()
      require(pixels.isNotEmpty())
      fun median(shift: Int) = pixels.map { (it shr shift) and 255 }.sorted()[pixels.size/2]
      "#%02X%02X%02X".format(median(16),median(8),median(0))
    }
    AsyncFunction("isolate") { uri: String ->
      val source = cached(uri)
      val bitmap = requireNotNull(BitmapFactory.decodeFile(source.path))
      val segmenter = SubjectSegmentation.getClient(SubjectSegmenterOptions.Builder()
        .enableForegroundBitmap().build())
      val subject = try {
        requireNotNull(Tasks.await(segmenter.process(InputImage.fromBitmap(bitmap, 0)),
          45, TimeUnit.SECONDS).foregroundBitmap)
      } finally {
        segmenter.close()
      }
      val cutout = save(subject,true)
      bitmap.recycle()
      subject.recycle()
      cutout
    }

    AsyncFunction("compose") { uri: String, cutout: String, background: String, shadow: Boolean, strokes: List<List<Double>> ->
      val bitmap = requireNotNull(BitmapFactory.decodeFile(cached(uri).path))
      val w = bitmap.width
      val h = bitmap.height
      val subject = requireNotNull(BitmapFactory.decodeFile(cached(cutout).path))
      require(subject.width == w && subject.height == h)
      val layer = subject.copy(Bitmap.Config.ARGB_8888, true)
      val brush = Paint(Paint.ANTI_ALIAS_FLAG)
      val mask = Canvas(layer)
      for (stroke in strokes) {
        brush.shader = if (stroke[3] > 0) BitmapShader(bitmap, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) else null
        brush.xfermode = if (stroke[3] > 0) null else PorterDuffXfermode(PorterDuff.Mode.CLEAR)
        mask.drawCircle((stroke[0]*w).toFloat(), (stroke[1]*h).toFloat(), (stroke[2]*w).toFloat(), brush)
      }
      subject.recycle()
      bitmap.recycle()
      val result = Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
      val canvas = Canvas(result)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG)
      val shades = when (background) {
        "stone" -> intArrayOf(0xffede2d3.toInt(),0xffcbbbaf.toInt(),0xfff9efe5.toInt())
        "sand" -> intArrayOf(0xffbe9876.toInt(),0xffecd4b9.toInt(),0xfffff5df.toInt())
        "blush" -> intArrayOf(0xffe598ac.toInt(),0xfff4cbd2.toInt(),0xfffff2ec.toInt())
        "sage" -> intArrayOf(0xff8dae99.toInt(),0xffd1e5d5.toInt(),0xfff7f6eb.toInt())
        "dusk" -> intArrayOf(0xff7662ae.toInt(),0xffcfabe8.toInt(),0xffffd7ba.toInt())
        "slate" -> intArrayOf(0xff303a49.toInt(),0xff68788c.toInt(),0xffb7c3cc.toInt())
        "sky" -> intArrayOf(0xff96c7eb.toInt(),0xffdaeaff.toInt(),0xfff0f7ff.toInt())
        else -> intArrayOf(Color.parseColor(background),Color.parseColor(background))
      }
      paint.shader = LinearGradient(0f,0f,w*.35f,h.toFloat(),shades,null,Shader.TileMode.CLAMP)
      if (background == "stone") {
        val context = requireNotNull(appContext.reactContext)
        val backdrop = context.assets.open("studio-stone.webp").use { requireNotNull(BitmapFactory.decodeStream(it)) }
        canvas.drawBitmap(backdrop,null,Rect(0,0,w,h),Paint(Paint.FILTER_BITMAP_FLAG))
        backdrop.recycle()
      } else {
        canvas.drawPaint(paint)
      }
      val backdropUri = save(result, false)
      result.eraseColor(Color.TRANSPARENT)
      if (shadow) {
        val shade = Paint()
        shade.color = 0x38000000
        shade.maskFilter = BlurMaskFilter(w*.016f,BlurMaskFilter.Blur.NORMAL)
        canvas.drawBitmap(layer.extractAlpha(),w*.006f,h*.012f,shade)
      }
      canvas.drawBitmap(layer,0f,0f,null)
      layer.recycle()
      val layerUri = save(result,true)
      result.recycle()
      listOf(backdropUri,layerUri)
    }

    AsyncFunction("place") { bg: String, fg: String, x: Double, y: Double, scale: Double ->
      val result = requireNotNull(BitmapFactory.decodeFile(cached(bg).path, BitmapFactory.Options().apply { inMutable = true }))
      val layer = requireNotNull(BitmapFactory.decodeFile(cached(fg).path))
      val w = result.width.toFloat()
      val h = result.height.toFloat()
      require(scale in 0.35..2.0 && x in -0.6..0.6 && y in -0.6..0.6)
      // Count subject coverage independently of the opaque backdrop and faint shadow.
      val line = IntArray(layer.width)
      var total = 0
      var visible = 0
      for (j in 0 until layer.height) {
        layer.getPixels(line, 0, layer.width, 0, j, layer.width, 1)
        val ty = (j + 0.5 - h / 2) * scale + h * (0.5 + y)
        for (i in line.indices) {
          if (Color.alpha(line[i]) < 128) continue
          total++
          if (ty < 0 || ty >= h) continue
          val tx = (i + 0.5 - w / 2) * scale + w * (0.5 + x)
          if (tx >= 0 && tx < w) visible++
        }
      }
      if (total == 0 || visible * 10 < total) {
        result.recycle()
        layer.recycle()
        return@AsyncFunction ""
      }
      val canvas = Canvas(result)
      canvas.translate(x.toFloat()*w,y.toFloat()*h)
      canvas.scale(scale.toFloat(),scale.toFloat(),w/2f,h/2f)
      canvas.drawBitmap(layer,0f,0f,Paint(Paint.FILTER_BITMAP_FLAG))
      layer.recycle()
      val output = save(result,false)
      result.recycle()
      output
    }
  }

  private fun cached(uri: String): File {
    val cache = requireNotNull(appContext.reactContext).cacheDir.canonicalFile
    val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
    require(file.toPath().startsWith(cache.toPath()))
    return file
  }

  private fun save(image: Bitmap, lossless: Boolean): String {
    val cache = requireNotNull(appContext.reactContext).cacheDir
    val file = File.createTempFile("studio-", if(lossless) ".png" else ".webp",cache)
    try {
      file.outputStream().use { check(image.compress(if(lossless) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.WEBP,96,it)) }
      return Uri.fromFile(file).toString()
    } catch (e: Exception) {
      file.delete()
      throw e
    }
  }
}
