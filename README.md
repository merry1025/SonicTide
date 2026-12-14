# SonicTide · 声潮

**Visual effects for Music on Windows PC**

把正在播放的音乐变成海上的烟花、流动的金属、极光与飞舞的樱花。音频分析和画面渲染都在本机完成。

A real-time Windows music visualizer with four scenes. Capture desktop audio, use a microphone, or drop a song into the window. The interface is in Simplified Chinese.

[**下载 Windows 版 · Download v3.3.0**](https://github.com/merry1025/SonicTide/releases/download/v3.3.0/SonicTide_3.3_Windows.zip)　·　[版本说明 · Release notes](https://github.com/merry1025/SonicTide/releases/tag/v3.3.0)　·　[中文使用手册](docs/guide.zh-CN.txt)

## 四个场景 · Scene gallery

| 1　深海月光 · Moonlit Sea | 2　鎏金引力 · Golden Gravity |
| --- | --- |
| ![海平线上的琥珀色频谱与烟花倒影](docs/images/moonlight.webp) | ![明暗交织的金属粒子环](docs/images/gravity.webp) |
| 海平线从左到右对应低频到高频。重音点亮烟花，海浪沿着乐句轻轻起伏。<br><br>The horizon maps bass to treble from left to right. Accents set off fireworks over gentle swells. | 节拍点亮金属反光，粒子环平滑舒展。可切换黑金、白银、玫瑰金和深空钛。<br><br>Reflections flash on the beat while the particle ring expands smoothly. Choose from four metal finishes. |
| **3　北极之夜 · Arctic Night** | **4　樱花幻境 · Sakura Dream** |
| ![两侧绯红、中间青绿的极光与雪山倒影](docs/images/aurora.webp) | ![樱花树下，花瓣从日落时的湖面旋起](docs/images/sakura.webp) |
| 青绿色光幕随鼓点展开，绯红只在左右外缘渐入。<br><br>Drums spread the blue-green aurora across the peaks. Crimson stays at the edges. | 低音带动近处的花瓣，高音带动远处的花瓣。音乐停下，水面仍有涟漪。<br><br>Bass lifts nearby petals and treble stirs distant ones. Ripples linger in silence. |

## 快速开始 · Quick start

1. 下载并完整解压 **SonicTide_3.3_Windows.zip**，保留三个 DLL，双击 **SonicTide.exe**。GitHub 自动生成的 Source code 压缩包仅供开发使用。  
   Extract the full Windows ZIP and run **SonicTide.exe** beside its three DLLs. Choose the Windows asset for a ready-to-run copy.
2. 播放一首歌，保留右上角的「系统声音」。也可以切换麦克风、拖入本地音乐，或选「律动演示」静音预览。  
   Play music through the default Windows output. The top-right source menu also offers microphone input, local files and a silent simulated beat.
3. 先试律动 **68%**、环境 **65%**、速度 **1.00×**。拖动金属推杆调节画面响应，按 **F** 全屏，移动鼠标唤回控制台。  
   Try 68% response, 65% ambience and 1.00× speed. Drag the lever to tune sensitivity. Press **F** for fullscreen and move the pointer to show the controls.

![声潮控制台 · Scene selector, response lever and dials](docs/images/controls.webp)

### 烟花节奏 · Firework timing

在深海月光按 **M** 切换克制、均衡、热烈。节拍清晰时，均衡档以每 12 拍约 4 次为目标。程序根据近期低频冲击、响度和频谱变化判断音乐是否进入高潮，优先在增强后的强拍绽放双层金色烟花。持续长音可能只点亮焰线。

Press **M** in Moonlit Sea for restrained, balanced or lively fireworks. Balanced aims for about four bursts per twelve clear beats. A rise in bass impact, loudness and spectral activity can trigger a double gold bloom on a strong accent. Sustained notes may light only the horizon.

### 快捷键 · Shortcuts

| 按键 · Key | 功能 | Action |
| --- | --- | --- |
| 1–4 | 选择场景 | Select scene |
| ↑ / ↓ | 调节律动强度 | Adjust response |
| M | 切换烟花频率或金属材质 | Cycle fireworks or metal finishes |
| W | 显示或隐藏环境特效 | Toggle environmental effects |
| Q / I | 切换画质 / 显示性能 | Cycle quality / show performance |
| Space | 暂停或继续，外部播放器不受影响 | Pause or resume without controlling other apps |
| F / F11 / Esc | 切换全屏 / 退出全屏 | Toggle or exit fullscreen |

## 运行环境与排查 · Requirements and troubleshooting

推荐 Windows 11、.NET Framework 4.8、[Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) 和支持 WebGL 2 的显卡。若频谱不动，检查播放器是否使用 Windows 默认输出设备。麦克风需要桌面应用访问权限。画面卡顿时按 **Q** 降低画质。

Windows 11, .NET Framework 4.8, WebView2 Runtime and a WebGL 2 capable GPU are recommended. If the meter stays flat, check the default playback device or desktop microphone permissions. For unsupported codecs, play the track externally with system audio selected. Press **Q** to lower GPU load.

系统声音和话筒输入使用 4096 点 FFT，分为 96 个对数频段。声潮不保存录音，也不上传音频。  
Live input uses a 4,096-point FFT and 96 logarithmic frequency bands. SonicTide processes audio locally without recording or uploading it.

## 从源码构建 · Build from source

在 64 位 Windows 上，把以下三个 DLL 从 Windows 发布包复制到 `build.cmd` 同级目录，运行 `build.cmd`。它使用 .NET Framework C# 编译器生成 x86 应用，并将网页和着色器嵌入程序。

On 64-bit Windows with the .NET Framework compiler, copy the following files from the Windows release beside `build.cmd`, then run it. The script builds an x86 executable with the renderer embedded. The corresponding [Microsoft.Web.WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.864.35) version is **1.0.864.35**.

- `Microsoft.Web.WebView2.Core.dll`
- `Microsoft.Web.WebView2.WinForms.dll`
- `WebView2Loader.dll` (x86)

`build.cmd --qa` 生成测试程序。运行 `SonicTide.Check.exe` 后，它会执行 `test/steps.txt`，把截图和日志写入 `test/`。  
For a rendering smoke test, build with `build.cmd --qa` and run `SonicTide.Check.exe`. It executes `test/steps.txt` and writes captures and a log under `test/`.

## 许可 · License

[GNU GPL v3](LICENSE) · Microsoft WebView2 组件适用 [Microsoft 的许可条款](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.864.35/License)。  
The Microsoft WebView2 components are distributed under Microsoft's own terms.

