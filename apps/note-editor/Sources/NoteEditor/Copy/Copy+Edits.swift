import Foundation
import NoteEditorKit

/// The words of an edit on its way to the tablet, of a change to a selection, and of Cut, Copy and Paste.
nonisolated extension Copy {
    // MARK: Edits (#313, #314, #330)

    static let movePageUp = String(localized: "Move Page Up")
    static let movePageDown = String(localized: "Move Page Down")
    static let revertToBackup = String(localized: "Revert to Backup")
    static let revertMessage = String(
        localized:
            "The note on the tablet is replaced by this backup. A backup of the note as it is now is kept first, and Undo starts over."
    )
    static let noBackups = String(localized: "No Backups Yet")
    static let revert = String(localized: "Revert")
    static let dismiss = String(localized: "Dismiss")
    static let openConflictNote = String(localized: "Open Conflict Note", comment: "Refusal bar button (#475)")

    /// The notice while edits cannot be sent (#520, #695): why, how many edits wait, what happens
    /// to them, and the step that sends them.
    static func editsWaiting(_ count: Int, for reason: HoldReason = .unreachable) -> String {
        if reason == .helperOff { return editsWaitingForHelper(count) }
        let waiting =
            count == 1
            ? String(
                localized:
                    "The tablet cannot be reached. 1 edit waits on this Mac and is sent when the tablet is back.")
            : String(
                localized:
                    "The tablet cannot be reached. \(count) edits wait on this Mac and are sent when the tablet is back."
            )
        return "\(waiting) \(reconnectStep)"
    }

    private static func editsWaitingForHelper(_ count: Int) -> String {
        let waiting =
            count == 1
            ? String(
                localized:
                    "Send & Insert is turned off on the tablet. 1 edit waits on this Mac and is sent when it is on.")
            : String(
                localized:
                    "Send & Insert is turned off on the tablet. \(count) edits wait on this Mac and are sent when it is on."
            )
        return "\(waiting) \(helperOnStep)"
    }

    /// Where the person turns the plugin back on.
    static let helperOnStep = String(localized: "Turn it on in the tablet's Settings › Apps › Plugins.")

    /// The step that brings the tablet back over Advanced mode's route, cable or Wi-Fi (#496).
    static let reconnectStep = String(localized: "Connect the tablet by cable or Wi-Fi and unlock it.")

    static let saveHeldCopy = String(
        localized: "Save a Copy…", comment: "Notice button while the tablet is away (#520)")
    static let dropHeldEdits = String(
        localized: "Drop Edits…", comment: "Notice button while the tablet is away (#520)")

    static func dropHeldTitle(_ count: Int) -> String {
        count == 1
            ? String(localized: "Drop the edit that waits for the tablet?")
            : String(localized: "Drop the \(count) edits that wait for the tablet?")
    }

    static let dropHeldMessage = String(
        localized: "Each edit is taken back from the page. Save a copy first to keep them in a note of its own.")
    static func dropEdits(_ count: Int) -> String {
        count == 1 ? String(localized: "Drop Edit") : String(localized: "Drop \(count) Edits")
    }

    static func heldEditsDropped(_ count: Int) -> String {
        count == 1
            ? String(localized: "The edit that waited for the tablet was taken back.")
            : String(localized: "The \(count) edits that waited for the tablet were taken back.")
    }

    static let openingConflictNote = String(localized: "Opening…", comment: "Refusal bar button while the note copies")

    static func cannotOpenConflict(_ name: String, _ reason: String) -> String {
        String(localized: "The conflict note “\(name)” could not be opened: \(reason)")
    }

    static func revertTitle(_ date: String) -> String {
        String(localized: "Revert the note to the backup of \(date)?")
    }

    static let editOnlyFromTablet = String(localized: "Open the note from the tablet to edit it.")
    static let waitForSends = String(localized: "Wait until every edit reached the tablet.")

    static func sendingEdits(_ count: Int) -> String {
        String(localized: "Edits on their way to the tablet: \(count)")
    }

    /// The sync line while Revert to Backup sends the backup (#530).
    static let revertingToBackup = String(localized: "Reverting the note on the tablet to the backup")

    // MARK: Resize, rotate and flip (#326)

    /// A change's name in Tools and in VoiceOver's actions, as Preview's Tools menu names them.
    static func name(of change: SelectionChange) -> String {
        switch change {
        case .rotateLeft: String(localized: "Rotate Left")
        case .rotateRight: String(localized: "Rotate Right")
        case .flipHorizontal: String(localized: "Flip Horizontal")
        case .flipVertical: String(localized: "Flip Vertical")
        case .makeLarger: String(localized: "Make Larger")
        case .makeSmaller: String(localized: "Make Smaller")
        }
    }

    /// Why a change of a selection did not start, and what to do.
    enum ChangeRefusal {
        case tooLarge, textBoxTurned, pictureNotPrepared, pictureOnItsWay, noMargins, noSubject, noPage, noBackground,
            imageNotRead
    }

    static func refusal(_ refusal: ChangeRefusal) -> String {
        switch refusal {
        case .tooLarge: String(localized: "The selection does not fit on the page after this change. Nothing changed.")
        case .textBoxTurned:
            String(localized: "A text box can be resized but not rotated or flipped: the tablet keeps it upright.")
        case .pictureNotPrepared: String(localized: "The image could not be prepared for the tablet. Try again.")
        case .pictureOnItsWay: String(localized: "Wait until the image's change reaches the tablet, then try again.")
        case .noMargins: String(localized: "This image has no margins to trim.")
        case .noSubject: String(localized: "No subject was found in this image. Nothing changed.")
        case .noPage: String(localized: "No page was found in this image. Nothing changed.")
        case .noBackground: String(localized: "The subject fills this image, so there is no background to remove.")
        case .imageNotRead: String(localized: "This image could not be read. Nothing changed.")
        }
    }

    // MARK: Cut, Copy and Paste of elements (#327)

    static let duplicate = String(localized: "Duplicate")
    static let cannotDuplicate = String(
        localized: """
            This selection cannot be duplicated: it holds ink in a colour the tablet's pens do not use.
            """)

    static let addToClipboard = String(localized: "Add to Clipboard")
    static let addToClipboardHelp = String(
        localized: """
            Select ink, text boxes or images on a note opened from the tablet. Ink in a colour the \
            tablet's pens do not use can be copied only as a picture.
            """)
    static let cannotCut = String(
        localized: "This selection holds ink in a colour the tablet's pens do not use: copy it as a picture instead.")

    static func refusal(_ refusal: PasteRefusal) -> String {
        switch refusal {
        case .imageOnItsWay: Self.refusal(ChangeRefusal.pictureOnItsWay)
        case .largerThanThePage: String(localized: "The copied elements are larger than this page.")
        }
    }

    /// An edit's name in the menu.
    static func name(of edit: NoteEdit) -> String {
        switch edit {
        case .movePage: String(localized: "Move Page")
        case .insertPage: String(localized: "Insert Page")
        case .removePages(let at) where at.count > 1: String(localized: "Delete Pages")
        case .removePages: String(localized: "Delete Page")
        case .restorePages(let at) where at.count > 1: String(localized: "Restore Pages")
        case .restorePages: String(localized: "Restore Page")
        case .moveElements: String(localized: "Move")
        case .insertPicture: String(localized: "Insert Picture")
        case .insertText: String(localized: "Insert Text Box")
        case .insertShape: String(localized: "Insert Shape")
        case .pasteElements: String(localized: "Paste")
        case .editText: editTextBox
        case .revertInsert: String(localized: "Remove Insert")
        case .transformElements(let transform) where transform.pictureChange != nil:
            transform.pictureChange.map(name(of:)) ?? ""
        case .transformElements(let transform):
            switch transform.kind {
            case .resize: String(localized: "Resize")
            case .rotate: String(localized: "Rotate")
            case .flip: String(localized: "Flip")
            }
        case .deleteElements: String(localized: "Delete")
        case .setHeading: heading
        case .restyleElements(let restyle):
            switch restyle.kind {
            case .colour: String(localized: "Change Colour")
            case .width: String(localized: "Change Width")
            case .line: String(localized: "Change Line")
            case .fill: String(localized: "Fill")
            }
        case .restoreElements: String(localized: "Restore")
        case .changeTemplate: String(localized: "Change Template")
        case .insertKeyword: String(localized: "Add Keyword")
        case .removeKeyword: String(localized: "Remove Keyword")
        case .restoreKeywords: String(localized: "Restore Keyword")
        case .restoreTemplates: String(localized: "Restore Template")
        }
    }
}
