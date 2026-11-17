package shopsure.qa;

import android.os.SystemClock;
import android.graphics.Rect;
import com.android.uiautomator.core.UiObject;
import com.android.uiautomator.core.UiSelector;
import com.android.uiautomator.testrunner.UiAutomatorTestCase;
import java.io.File;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Device-only two-pointer regression. Compiled with the existing Android SDK. */
public class ShopSurePinchQa extends UiAutomatorTestCase {
  private UiObject photo() {
    return new UiObject(new UiSelector().description("Product photo zoom"));
  }

  private void guard() throws Exception {
    assertEquals("Paused: ShopSure is not foreground", "host.exp.exponent", getUiDevice().getCurrentPackageName());
    assertTrue("Paused: product viewer is not open", photo().exists());
  }

  private int level() throws Exception {
    String caption = new UiObject(new UiSelector().textStartsWith("Pinch to zoom")).getText();
    Matcher value = Pattern.compile("(\\d+)%").matcher(caption);
    assertTrue("Viewer did not report a valid zoom level", value.find());
    return Integer.parseInt(value.group(1));
  }

  private int waitForChange(int previous) throws Exception {
    long deadline = SystemClock.uptimeMillis() + 3000;
    int value;
    do {
      guard();
      value = level();
      if (value != previous) return value;
      SystemClock.sleep(100);
    } while (SystemClock.uptimeMillis() < deadline);
    return value;
  }

  private void capture(String suffix) throws Exception {
    guard();
    String prefix = getParams().getString("capturePrefix");
    assertTrue(getUiDevice().takeScreenshot(new File("/sdcard/" + prefix + "-" + suffix + ".png")));
  }

  public void testProductPinch() throws Exception {
    guard();
    new UiObject(new UiSelector().text("Reset zoom")).click();
    getUiDevice().waitForIdle(1000);
    assertEquals(100, level());
    capture("before");
    guard();
    assertTrue("Two-pointer outward injection failed", photo().pinchOut(70, 40));
    int enlarged = waitForChange(100);
    capture("out");
    assertTrue("Real outward pinch did not enlarge the photo", enlarged > 100 && enlarged <= 400);
    guard();
    Rect area = photo().getBounds();
    // Keep both ends away from Android's system Back edges.
    int left = area.left + area.width() / 4;
    int right = area.left + 3 * area.width() / 4;
    assertTrue("Sideways drag injection failed", getUiDevice().swipe(right, area.centerY(), left, area.centerY(), 40));
    getUiDevice().waitForIdle(1000);
    capture("pan-left");
    guard();
    assertTrue("Reverse drag injection failed", getUiDevice().swipe(left, area.centerY(), right, area.centerY(), 40));
    getUiDevice().waitForIdle(1000);
    capture("pan-right");
    guard();
    assertTrue("Two-pointer inward injection failed", photo().pinchIn(70, 40));
    int reduced = waitForChange(enlarged);
    capture("in");
    assertTrue("Real inward pinch did not reduce the photo", reduced >= 100 && reduced < enlarged);
    System.out.println("ShopSure physical pinch: 100% -> " + enlarged + "% -> " + reduced + "%");
    guard();
    new UiObject(new UiSelector().text("Reset zoom")).click();
  }
}
