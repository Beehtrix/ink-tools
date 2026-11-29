// Crop, Trim Margins and Invert of an image on a page (#355): pure operations on its grey pixels,
// which the app sends as an image replacement through `ElementTransform`, as Rotate and Flip are
// sent (#326). Only Manta tones: every pixel stays one of the 16 greys (`MantaGreys`).
import CoreGraphics
import Foundation

/// An image's grey pixels, one byte each, row by row from the top left.
public struct PictureEdit: Sendable, Equatable {
    public let width: Int
    public let height: Int
    public let pixels: [UInt8]

    public init(width: Int, height: Int, pixels: [UInt8]) {
        self.width = width
        self.height = height
        self.pixels = pixels
    }

    /// The greys that count as a margin when trimming: the two lightest of the 16, as a scan's
    /// paper is rarely pure white.
    public static let marginGreys = MantaGreys.levels.suffix(2)

    /// The pixels inside `rect` (image pixels, whole numbers), nil when it holds no pixel of the
    /// image or keeps the whole image, so nothing is sent.
    public func cropped(to rect: CGRect) -> PictureEdit? {
        let kept = rect.integral.intersection(CGRect(x: 0, y: 0, width: width, height: height))
        guard !kept.isNull, kept.width >= 1, kept.height >= 1,
            kept.size != CGSize(width: width, height: height)
        else { return nil }
        let (left, top, keptWidth, keptHeight) = (Int(kept.minX), Int(kept.minY), Int(kept.width), Int(kept.height))
        let rows = (top..<(top + keptHeight)).flatMap { row in
            pixels[(row * width + left)..<(row * width + left + keptWidth)]
        }
        return PictureEdit(width: keptWidth, height: keptHeight, pixels: rows)
    }

    /// The smallest box, in image pixels, that holds every pixel darker than the margin greys; nil
    /// when the whole image is margin, so a trim never leaves an empty image.
    public func trimmedBox() -> CGRect? {
        var (minX, minY, maxX, maxY) = (width, height, -1, -1)
        for row in 0..<height {
            for column in 0..<width where !Self.marginGreys.contains(pixels[row * width + column]) {
                minX = min(minX, column)
                maxX = max(maxX, column)
                minY = min(minY, row)
                maxY = max(maxY, row)
            }
        }
        guard maxX >= 0 else { return nil }
        return CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)
    }

    /// Each grey turned to its opposite, black for white, rounded to the 16 greys.
    public func inverted() -> PictureEdit {
        PictureEdit(
            width: width, height: height,
            pixels: pixels.map { MantaGreys.nearest(Int(UInt8.max) - Int($0)) })
    }

    /// Where the part `kept` (image pixels) of an image shown at `box` on its page sits after a
    /// crop: the same place it had, so the rest of the page does not move.
    public func box(keeping kept: CGRect, of box: EditRect) -> EditRect {
        let scaleX = Double(box.right - box.left) / Double(width)
        let scaleY = Double(box.bottom - box.top) / Double(height)
        return EditRect(
            CGRect(
                x: Double(box.left) + kept.minX * scaleX, y: Double(box.top) + kept.minY * scaleY,
                width: kept.width * scaleX, height: kept.height * scaleY))
    }
}

/// An image's edit in place, from Tools or crop mode (#355).
public enum PictureChange: Sendable, Equatable {
    /// Keep the part `rect`, in image pixels.
    case crop(CGRect)
    /// Keep the box that holds every pixel darker than the margin greys.
    case trimMargins
    /// Turn each grey to its opposite.
    case invert
}
