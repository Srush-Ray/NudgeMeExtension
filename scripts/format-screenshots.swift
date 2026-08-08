import Foundation
import AppKit

let fileManager = FileManager.default
let currentDir = fileManager.currentDirectoryPath
let screenshotsDir = "\(currentDir)/screenshots"
let storeScreenshotsDir = "\(currentDir)/screenshots/store_ready"

try? fileManager.createDirectory(atPath: storeScreenshotsDir, withIntermediateDirectories: true)

let files = try fileManager.contentsOfDirectory(atPath: screenshotsDir)
    .filter { $0.hasSuffix(".png") || $0.hasSuffix(".jpg") }
    .sorted()

print("Found \(files.count) raw screenshots to format...")

let canvasWidth: CGFloat = 1280
let canvasHeight: CGFloat = 800
let backgroundColor = NSColor(red: 11/255.0, green: 15/255.0, blue: 23/255.0, alpha: 1.0) // #0B0F17 obsidian dark

for (index, file) in files.enumerated() {
    let inputPath = "\(screenshotsDir)/\(file)"
    guard let sourceImage = NSImage(contentsOfFile: inputPath) else {
        print("Skipping invalid image: \(file)")
        continue
    }
    
    let canvasRect = NSRect(x: 0, y: 0, width: canvasWidth, height: canvasHeight)
    let offscreenRep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: Int(canvasWidth),
        pixelsHigh: Int(canvasHeight),
        bitsPerSample: 8,
        samplesPerPixel: 3, // RGB 24-bit (no alpha)
        hasAlpha: false,
        isPlanar: false,
        colorSpaceName: .calibratedRGB,
        bytesPerRow: 0,
        bitsPerPixel: 24
    )!
    
    NSGraphicsContext.saveGraphicsState()
    let context = NSGraphicsContext(bitmapImageRep: offscreenRep)!
    NSGraphicsContext.current = context
    
    // Fill dark background
    backgroundColor.set()
    canvasRect.fill()
    
    // Calculate aspect fit scaled size for screenshot
    let srcSize = sourceImage.size
    let padding: CGFloat = 40.0
    let availW = canvasWidth - (padding * 2)
    let availH = canvasHeight - (padding * 2)
    
    let scale = min(availW / srcSize.width, availH / srcSize.height)
    let targetW = srcSize.width * scale
    let targetH = srcSize.height * scale
    
    let targetX = (canvasWidth - targetW) / 2.0
    let targetY = (canvasHeight - targetH) / 2.0
    
    let drawRect = NSRect(x: targetX, y: targetY, width: targetW, height: targetH)
    
    // Draw subtle card border/shadow background box behind screenshot
    let borderRect = drawRect.insetBy(dx: -4, dy: -4)
    NSColor(red: 30/255.0, green: 41/255.0, blue: 59/255.0, alpha: 1.0).set()
    let borderPath = NSBezierPath(roundedRect: borderRect, xRadius: 12, yRadius: 12)
    borderPath.fill()
    
    sourceImage.draw(in: drawRect, from: .zero, operation: .copy, fraction: 1.0)
    
    NSGraphicsContext.restoreGraphicsState()
    
    let outFileName = "screenshot_\(index + 1)_1280x800.png"
    let outPath = "\(storeScreenshotsDir)/\(outFileName)"
    let pngData = offscreenRep.representation(using: .png, properties: [:])!
    try pngData.write(to: URL(fileURLWithPath: outPath))
    
    print("✅ Created Store Ready Screenshot [\(index + 1)/\(files.count)]: \(outFileName) (1280x800, 24-bit RGB)")
}

print("🎉 Finished formatting all screenshots!")
