// One WebGL setup for both the shared software runner and a dedicated L4.
// Fail closed on the GPU host, where a fallback would invalidate the run.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

export async function launchBrowser(...extra) {
  const gpu = process.env.UTS_GPU === '1';
  const renderer = gpu
    ? [
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--use-angle=vulkan',
        '--enable-webgl',
        '--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE',
        '--disable-vulkan-surface',
        '--ozone-platform=headless',
      ]
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--disable-dev-shm-usage', ...renderer, ...extra],
  });
  if (gpu) {
    try {
      const page = await browser.newPage();
      const name = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      });
      await page.close();
      console.log('Chrome', browser.version(), name);
      assert.match(name, /NVIDIA.*L4\b/i);
      assert.doesNotMatch(name, /swiftshader|llvmpipe|software/i);
    } catch (error) {
      await browser.close();
      throw error;
    }
  }
  return browser;
}
