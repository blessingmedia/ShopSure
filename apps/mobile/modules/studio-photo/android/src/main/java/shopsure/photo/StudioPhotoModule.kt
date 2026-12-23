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
    AsyncFunction("compose") { uri: String, background: String, shadow: Boolean, strokes: List<List<Double>> ->
      val cache = requireNotNull(appContext.reactContext).cacheDir
      val source = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
      require(source.toPath().startsWith(cache.canonicalFile.toPath()))
      val bitmap = requireNotNull(BitmapFactory.decodeFile(source.path))
      val w = bitmap.width
      val h = bitmap.height
      val segmenter = SubjectSegmentation.getClient(SubjectSegmenterOptions.Builder()
        .enableForegroundBitmap().build())
      val subject = try {
        requireNotNull(Tasks.await(segmenter.process(InputImage.fromBitmap(bitmap, 0)),
          45, TimeUnit.SECONDS).foregroundBitmap)
      } finally {
        segmenter.close()
      }
      val layer = subject.copy(Bitmap.Config.ARGB_8888, true)
      val brush = Paint(Paint.ANTI_ALIAS_FLAG)
      val mask = Canvas(layer)
      for (stroke in strokes) {
        brush.shader = if (stroke[3] > 0) BitmapShader(bitmap, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) else null
        brush.xfermode = if (stroke[3] > 0) null else PorterDuffXfermode(PorterDuff.Mode.CLEAR)
        mask.drawCircle((stroke[0]*w).toFloat(), (stroke[1]*h).toFloat(), (stroke[2]*w).toFloat(), brush)
      }
      val result = Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
      val canvas = Canvas(result)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG)
      val shades = when (background) {
        "stone" -> intArrayOf(0xffede2d3.toInt(),0xffcbbbaf.toInt(),0xfff9efe5.toInt())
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
      if (shadow) {
        val shade = Paint()
        shade.color = 0x38000000
        shade.maskFilter = BlurMaskFilter(w*.016f,BlurMaskFilter.Blur.NORMAL)
        canvas.drawBitmap(layer.extractAlpha(),w*.006f,h*.012f,shade)
      }
      canvas.drawBitmap(layer,0f,0f,null)
      val file = File.createTempFile("studio-", ".webp",cache)
      file.outputStream().use { check(result.compress(Bitmap.CompressFormat.WEBP,96,it)) }
      Uri.fromFile(file).toString()
    }
  }
}
