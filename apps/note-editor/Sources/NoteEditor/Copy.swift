import Foundation
import NoteEditorKit

/// Every visible word of Note Editor, in one place. English only (AGENTS.md, product
/// copy); each value goes through `String(localized:)`, and `make strings` refreshes the catalog.
nonisolated enum Copy {
    // MARK: Menus

    static let openFromTablet = String(localized: "Open from Tablet…")
    static let openFromTabletTitle = String(localized: "Open from Tablet")
    static let goMenu = String(localized: "Go")
    static let previousPage = String(localized: "Previous Page")
    static let nextPage = String(localized: "Next Page")
    static let firstPage = String(localized: "First Page")
    static let lastPage = String(localized: "Last Page")
    static let continuousScroll = String(localized: "Continuous Scroll")
    static let contactSheet = String(localized: "Contact Sheet")
    static let viewLayout = String(localized: "Show Pages As")
    static let actualSize = String(localized: "Actual Size")
    static let zoomIn = String(localized: "Zoom In")
    static let zoomOut = String(localized: "Zoom Out")
    static let zoomToFit = String(localized: "Zoom to Fit")
    static let zoomToWidth = String(localized: "Zoom to Width")
    static let zoom = String(localized: "Zoom")
    static let selectionTool = String(localized: "Selection Tool")
    static let rectangularSelection = String(localized: "Rectangular Selection")
    static let lassoSelection = String(localized: "Lasso Selection")
    static let copyReport = String(localized: "Copy Report")
    static let copyReportHelp = String(localized: "Copies what went wrong, to paste into a bug report")
    static let reportCopied = String(localized: "Report copied")
    static let elementBlockUnreadable = String(localized: "its element block cannot be read")

    // MARK: Notebook window

    static let pages = String(localized: "Pages")
    static let loadingPage = String(localized: "Drawing the page…")
    static let pageFailedTitle = String(localized: "This page cannot be drawn")
    static let pageFailedNext = String(localized: "Other pages may still open. Copy the note from the tablet again.")
    static let unreadableTitle = String(localized: "This file is not a notebook the app can read")
    static let unreadableNext = String(localized: "Open another .note file, or copy the note from the tablet again.")
    static let turnedOffTitle = String(localized: "Notebooks cannot be opened in this version")
    static let noPagesTitle = String(localized: "This notebook has no pages")
    static let noPagesNext = String(localized: "Open another .note file.")
    static let openAnother = String(localized: "Open Another File…")
    static let pageHasNoImage = String(localized: "The page has no image.")

    // MARK: Find, Headings and copy (#322, #331, #323)

    static let findMenu = String(localized: "Find")
    static let findItem = String(localized: "Find…")
    static let findNext = String(localized: "Find Next")
    static let findPrevious = String(localized: "Find Previous")
    static let findInNote = String(localized: "Find in Note")
    static let previousMatch = String(localized: "Previous Match")
    static let nextMatch = String(localized: "Next Match")
    static let done = String(localized: "Done")
    static let noResults = String(localized: "No results")
    static let sidebarShows = String(localized: "Sidebar")
    /// The toolbar's sidebar button, named as View › Toggle Sidebar (#460).
    static let toggleSidebar = String(localized: "Toggle Sidebar")
    static let headings = String(localized: "Headings")
    static let heading = String(localized: "Heading")
    static let noHeadingsTitle = String(localized: "No Headings")
    static let noHeadingsNext = String(localized: "Make a Heading on the tablet, then copy the note again.")
    static let headingsFailedTitle = String(localized: "The Headings cannot be read")
    static let headingsFailedNext = String(localized: "The pages still show. Copy the note again to see its Headings.")
    static let copyPageAsText = String(localized: "Copy Page as Text")
    static let copySelectionAsText = String(localized: "Copy Selection as Text")
    static let toolsMenu = String(localized: "Tools")
    static let copyNoteAsText = String(localized: "Copy Note as Text")
    static let textNotReady = String(localized: "The handwriting is still being read.")
    static let pageHasNoWords = String(localized: "This page has no recognised words.")
    static let selectionHasNoWords = String(localized: "The selection has no recognised words.")
    static let untitledNote = String(localized: "Note")
    static let exportVectorPDF = String(localized: "Export as Vector PDF…")
    static let exportPageSVG = String(localized: "Export Page as SVG…")
    static let exportVectorHelp = String(localized: "The ink as sharp outlines, over the page's template.")
    static let exportFailed = String(localized: "The note could not be exported")

    // MARK: Share (#467)

    /// The toolbar's Share button.
    static let share = String(localized: "Share")
    /// The two items of the toolbar's Share menu and of the File menu.
    static let shareNote = String(localized: "Share Note")
    static let sharePage = String(localized: "Share Page")
    /// Why a Share item is off: no note file, no page in view, or edits on their way.
    static let shareNeedsFile = String(localized: "Open the note from a file to share it.")
    static let shareNeedsPage = String(localized: "Go to a page to share it.")
    static let shareNoteWaits = String(localized: "The file lacks the edits on their way. Share the page.")

    // MARK: A live note (#315)

    static let syncing = String(localized: "Syncing…")
    static let tabletNotConnected = String(localized: "Tablet not connected. Connect the cable and unlock it.")
    static let copyUnreadable = String(localized: "The note copied from the tablet cannot be read.")
    static let readingHandwritingStart = String(localized: "Reading the handwriting…")

    // MARK: Open from Tablet

    static let loadingTablet = String(localized: "Reading the tablet…")
    static let notConnectedTitle = String(localized: "The tablet is not connected")
    static let notConnectedNext = String(localized: "Connect the tablet by cable or Wi-Fi, unlock it, then try again.")
    static let noNotesTitle = String(localized: "No notes in this folder")
    static let noNotesNext = String(localized: "Make a note on the tablet, then refresh.")
    static let notFoundTitle = String(localized: "This folder is not on the tablet")
    static let notFoundNext = String(localized: "Go back to the notes folder and choose again.")
    static let failedTitle = String(localized: "inkctl could not finish")
    static let failedNext = String(localized: "Fix the problem named above, then try again.")
    static let copyFailedTitle = String(localized: "The note could not be copied")
    static let openFailedTitle = String(localized: "The note could not be opened")
    static let reportIssue = String(localized: "Report an Issue…")

    // MARK: Help › Keyboard Shortcuts (#521)

    static let keyboardShortcuts = String(localized: "Keyboard Shortcuts")
    static let nudgeSelection = String(localized: "Move Selection")
    static let nudgeSelectionFar = String(localized: "Move Selection Ten Steps")
    static let openPageFromSheet = String(localized: "Open Page from Contact Sheet")
    static let clearSelection = String(localized: "Clear Selection")
    static let deleteSelection = String(localized: "Delete Selection")
    static let arrowsMove = String(localized: "With a selection, the arrows move it; else they turn pages.")
    static let cannotBeDrawn = String(localized: "cannot be drawn")
    static let tryAgain = String(localized: "Try Again")
    static let refresh = String(localized: "Refresh")
    static let enclosingFolder = String(localized: "Enclosing Folder")
    static let open = String(localized: "Open")
    static let cancel = String(localized: "Cancel")
    static let ok = String(localized: "OK")
    static let cancelled = String(localized: "The copy was cancelled.")
    static let folderKind = String(localized: "Folder")
    static let tabletHint = String(localized: "The app opens a copy; the note on the tablet stays as it is.")

    // MARK: Copy with values

    static func pageOf(_ page: Int, _ count: Int) -> String {
        String(localized: "Page \(page) of \(count)")
    }

    static func pageOfSelected(_ page: Int, _ count: Int, _ selected: Int) -> String {
        String(localized: "Page \(page) of \(count), \(selected) selected")
    }

    static func syncedAgo(_ seconds: Int) -> String {
        String(localized: "Synced \(seconds) s ago")
    }

    /// A failure's reason as a sentence, and the retry.
    static func syncFailed(_ reason: String) -> String {
        let sentence = reason.hasSuffix(".") ? reason : reason + "."
        return String(localized: "\(sentence) The app tries again in 2 s.")
    }

    /// Which copy a window still shows while the tablet does not answer, after a space.
    static func showingCopy(from time: Date) -> String {
        String(localized: " Showing the copy from \(time.formatted(date: .omitted, time: .standard)).")
    }

    static func selectedCount(_ selected: Int) -> String {
        String(localized: "Elements selected: \(selected)")
    }

    static func templateNotShown(_ style: String) -> String {
        String(localized: "Template \(style) cannot be drawn")
    }

    static func elementsNotSelectable(_ reason: String) -> String {
        String(localized: "Nothing on this page can be selected: \(reason)")
    }

    static func copying(_ name: String) -> String {
        String(localized: "Copying \(name) from the tablet…")
    }

    static func cannotCopy(_ tabletPath: String) -> String {
        String(localized: "\(tabletPath) is not a path the app can copy.")
    }

    static func cannotOpen(_ path: String, _ reason: String) -> String {
        String(localized: "\(path): \(reason)")
    }

    static func matchOf(_ match: Int, _ count: Int) -> String {
        String(localized: "\(match) of \(count)")
    }

    static func readingHandwriting(_ done: Int, _ count: Int) -> String {
        String(localized: "Reading page \(done) of \(count)…")
    }

    static func headingLabel(_ text: String, _ level: Int, _ page: Int, _ count: Int) -> String {
        String(localized: "\(text), level \(level), page \(page) of \(count)")
    }

    // MARK: Undo and Redo (#328)

    static let undoBare = String(localized: "Undo")
    static let redoBare = String(localized: "Redo")

    /// The Edit menu's Undo item for the newest edit, or the bare item with nothing to undo.
    static func undo(_ edit: NoteEdit?) -> String {
        guard let edit else { return undoBare }
        return String(localized: "Undo \(name(of: edit))")
    }

    static func redo(_ edit: NoteEdit?) -> String {
        guard let edit else { return redoBare }
        return String(localized: "Redo \(name(of: edit))")
    }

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

    /// The notice while the tablet cannot be reached (#520): how many edits wait, what happens to
    /// them, and the step that brings the tablet back.
    static func editsWaiting(_ count: Int) -> String {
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

    // MARK: Crop, trim and invert an image (#355)

    /// An image edit's name in Tools, in VoiceOver's actions and in Undo.
    static func name(of change: PictureChange) -> String {
        switch change {
        case .crop: cropImage
        case .trimMargins: String(localized: "Trim Image Margins")
        case .invert: String(localized: "Invert Image")
        case .removeBackground: String(localized: "Remove Image Background")
        case .straighten: String(localized: "Straighten Image")
        }
    }

    static let cropImage = String(localized: "Crop Image")

    // MARK: Remove an image's background and straighten an image (#357)

    /// The menu item that opens the preview of what Vision finds.
    static func previewItem(_ finding: NoteEditor.ImageFinding) -> String {
        switch finding {
        case .subject: String(localized: "Remove Image Background…")
        case .page: String(localized: "Straighten Image…")
        }
    }

    /// The sync line while Vision looks at the selected image, before its preview opens.
    static func looking(for finding: NoteEditor.ImageFinding) -> String {
        switch finding {
        case .subject: String(localized: "Finding the subject of the image…")
        case .page: String(localized: "Finding the page in the image…")
        }
    }

    /// The caption under the image before or after the change.
    static func imageCaption(after: Bool) -> String {
        after ? String(localized: "After") : String(localized: "Before")
    }

    /// What Apply does, by the change the preview shows.
    static func imageChangeNote(_ change: PictureChange) -> String {
        if case .removeBackground = change {
            return String(
                localized:
                    "The background becomes white. Apply replaces the image with this version in 16 greys. Edit › Undo restores the original."
            )
        }
        return String(
            localized: "Apply replaces the image with this version in 16 greys. Edit › Undo restores the original.")
    }
    static let apply = String(localized: "Apply")
    static let crop = String(localized: "Crop")
    static let cropHint = String(
        localized: "Drag a handle, or press Tab and the arrow keys, to choose the part of the image to keep.")

    /// Where a crop handle is, in image pixels from the image's top left.
    static func cropHandlePlace(x: Int, y: Int) -> String {
        String(localized: "At \(x), \(y) in the image")
    }

    /// What crop mode keeps, in image pixels.
    static func keepsPixels(width: Int, height: Int) -> String {
        String(localized: "Keeps \(width) × \(height) pixels")
    }

    /// A crop handle's name for VoiceOver and the keyboard.
    static func cropHandle(_ handle: ResizeHandle) -> String {
        switch handle {
        case .topLeft: String(localized: "Top left crop handle")
        case .top: String(localized: "Top crop handle")
        case .topRight: String(localized: "Top right crop handle")
        case .right: String(localized: "Right crop handle")
        case .bottomRight: String(localized: "Bottom right crop handle")
        case .bottom: String(localized: "Bottom crop handle")
        case .bottomLeft: String(localized: "Bottom left crop handle")
        case .left: String(localized: "Left crop handle")
        }
    }

    // MARK: Pages (#329)

    static let insertPageEllipsis = String(localized: "Insert Page…")
    static let deletePageEllipsis = String(localized: "Delete Page…")

    /// Delete Page… for one page, «Delete 3 Pages…» for several (#329).
    static func deletePagesEllipsis(_ count: Int) -> String {
        count > 1 ? String(localized: "Delete \(count) Pages…") : deletePageEllipsis
    }

    static func beforePage(_ page: Int) -> String {
        String(localized: "Before Page \(page)")
    }

    static let insertPageTitle = String(localized: "Insert Page")
    static let insertPlace = String(localized: "Place")
    static let template = String(localized: "Template")

    static func afterPage(_ page: Int) -> String {
        String(localized: "After Page \(page)")
    }

    static let insert = String(localized: "Insert")
    static let delete = String(localized: "Delete")
    static let lastPageStays = String(localized: "A note keeps at least one page.")

    static func deletePageTitle(_ page: Int) -> String {
        String(localized: "Delete page \(page)?")
    }

    /// The confirmation's title: the page by its number, or how many pages, from 0-based `pages`.
    static func deletePagesTitle(_ pages: [Int]) -> String {
        pages.count == 1 ? deletePageTitle(pages[0] + 1) : String(localized: "Delete \(pages.count) pages?")
    }

    /// The confirmation's message, naming each page of several by its number, from 0-based `pages`.
    static func deletePagesMessage(_ pages: [Int]) -> String {
        guard pages.count > 1 else {
            return String(localized: "The tablet deletes the page with its ink. Edit › Undo puts it back.")
        }
        let numbers = pages.map { String($0 + 1) }.formatted(.list(type: .and))
        return String(localized: "The tablet deletes pages \(numbers) with their ink. Edit › Undo puts them back.")
    }

    // MARK: Change Template (#337)

    /// Edit › Change Template… and the page list's item.
    static let changeTemplateEllipsis = String(localized: "Change Template…")
    /// The sheet's title.
    static let changeTemplateTitle = String(localized: "Change Template")

    /// The 1-based numbers of 0-based `pages`, as a list: «2 and 3».
    static func pageNumbers(_ pages: [Int]) -> String {
        pages.map { String($0 + 1) }.formatted(.list(type: .and))
    }

    /// How many selected pages the sheet names one by one before it counts them.
    static let pagesNamed = 3

    /// The sheet's choice of the selected pages, from 0-based `pages`: each page by its number up
    /// to `pagesNamed`, then how many.
    static func selectedPages(_ pages: [Int]) -> String {
        if pages.count == 1 { return String(localized: "Page \(pages[0] + 1)") }
        return pages.count <= pagesNamed
            ? String(localized: "Pages \(pageNumbers(pages))") : String(localized: "Selected Pages (\(pages.count))")
    }

    /// The confirmation's button: the change and the pages it changes, from 0-based `pages`.
    static func changePages(_ pages: [Int]) -> String {
        pages.count == 1
            ? String(localized: "Change Page \(pages[0] + 1)") : String(localized: "Change \(pages.count) Pages")
    }

    /// The sheet's choice of which pages change.
    static let templatePages = String(localized: "Pages")

    static func allPages(_ count: Int) -> String {
        String(localized: "All Pages (\(count))")
    }

    /// The sheet's button.
    static let change = String(localized: "Change")

    /// The confirmation's title before a change that hides content or drops a PDF background.
    static func changeTemplateAskTitle(_ pages: [Int]) -> String {
        pages.count == 1
            ? String(localized: "Change the template of page \(pages[0] + 1)?")
            : String(localized: "Change the template of \(pages.count) pages?")
    }

    /// The confirmation's message: the pages whose content the new template hides, then the pages
    /// that lose their PDF background, which only Undo brings back, or else the undo; each page by
    /// its number, from 0-based lists.
    static func changeTemplateWarning(hidden: [Int], pdf: [Int]) -> String {
        var lines: [String] = []
        if !hidden.isEmpty {
            lines.append(
                hidden.count == 1
                    ? String(
                        localized:
                            "Some content of page \(pageNumbers(hidden)) falls outside the new template and is hidden.")
                    : String(
                        localized:
                            "Some content of pages \(pageNumbers(hidden)) falls outside the new template and is hidden."
                    ))
        }
        if pdf.isEmpty {
            lines.append(String(localized: "Edit › Undo puts the old template back."))
        } else {
            lines.append(
                pdf.count == 1
                    ? String(
                        localized:
                            "Page \(pageNumbers(pdf)) loses its PDF background. Only Edit › Undo can bring it back.")
                    : String(
                        localized:
                            "Pages \(pageNumbers(pdf)) lose their PDF background. Only Edit › Undo can bring it back."))
        }
        return lines.joined(separator: " ")
    }

    static let readingTemplates = String(localized: "Reading the tablet's templates…")
    /// Insert pressed while the list loads (#531): the page is added once the list is read.
    static let insertWaits = String(localized: "The page is added once the tablet's templates are read.")
    static let customTemplates = String(localized: "Custom")

    /// Why the sheet offers only the note's own templates, or none, then `reason`: the plain cause
    /// and the next step. The list is read again when the sheet opens (#451).
    static func templatesFailed(_ reason: String, noteHasTemplates: Bool) -> String {
        noteHasTemplates
            ? String(localized: "Only this note's templates are shown: the tablet's list did not load. \(reason)")
            : String(
                localized:
                    "The tablet's list did not load, and no page of this note uses a template the Mac can send. \(reason)"
            )
    }

    /// The step after a list the tablet did not send: the sheet reads it again when it opens (#451).
    static let templatesNext = String(
        localized: "Check that the tablet is connected and awake, then open Insert Page again.")

    /// The plain cause of a list the tablet did not send, and the step that fits it (#531). inkctl's
    /// own words stay out of the sheet: they can carry a hint for the developer, such as an `adb`
    /// command.
    static func templatesCause(_ failure: InkctlFailure) -> String {
        switch failure {
        case .missing: "\(missingTitle). \(missingNext)"
        case .notConnected: thenNext(String(localized: "The Mac cannot reach the tablet."))
        case .notFound, .failed, .cancelled: thenNext(String(localized: "The tablet's answer could not be read."))
        }
    }

    /// The reason of a list the tablet did not send within the sheet's limit (#531), and the step.
    static func templatesTimedOut(_ limit: Duration) -> String {
        thenNext(String(localized: "The tablet did not answer within \(limit.components.seconds) seconds."))
    }

    /// A template list's cause, then the step that reads the list again.
    private static func thenNext(_ cause: String) -> String { "\(cause) \(templatesNext)" }

    /// A template's name as the picker shows it: a system one from its id, a custom one by its file name.
    static func templateName(_ choice: PageTemplateChoice) -> String {
        choice.isCustom ? choice.name : templateName(choice.value)
    }

    /// A template's name as the menu shows it, from its style: `style_8mm_ruled` reads «8mm ruled».
    /// shortcut: made from the style id, since the tablet's list names each system template only by
    /// its id (sn-plugin-lib 0.2.3 answers `name`, `vUri`, `hUri`, #451); use the tablet's own words
    /// if a later list gives them.
    static func templateName(_ style: String) -> String {
        let words = style.replacingOccurrences(of: "style_", with: "").replacingOccurrences(of: "_", with: " ")
        return words.prefix(1).uppercased() + words.dropFirst()
    }

    // MARK: Insert (#264)

    /// The File, Edit and View menus' names, as Help › Keyboard Shortcuts groups them (#521).
    static let fileMenu = String(localized: "File", comment: "A group of Keyboard Shortcuts: the File menu")
    static let editMenu = String(localized: "Edit", comment: "A group of Keyboard Shortcuts: the Edit menu")
    static let viewMenu = String(localized: "View", comment: "A group of Keyboard Shortcuts: the View menu")
    static let insertMenu = String(localized: "Insert")
    static let insertPictureEllipsis = String(localized: "Picture…")
    static let insertScreenshot = String(localized: "Screenshot")
    static let insertTextBox = String(localized: "Text Box", comment: "Insert menu item: the Text tool and a box")
    /// Edit › Edit Text Box, opening the box in place (#264, #509).
    static let editTextBox = String(
        localized: "Edit Text Box", comment: "Edit menu item, undo name and accessibility action")
    static let editTextBoxHelp = String(
        localized: "Select one text box to edit its text.", comment: "Why Edit Text Box is off")
    static let textBoxNeedsText = String(
        localized: "A text box needs text. To remove it, press Escape, select the text box and choose Edit › Delete.",
        comment: "Why Done is off for an opened text box with no text")
    static let newTextBoxNeedsText = String(
        localized: "Type text to send the text box. Escape removes it.",
        comment: "Why Done is off for a new text box with no text")
    static let endTextTool = String(localized: "End Text Tool")
    static let textBoxNotSent = String(
        localized: "The text box was not sent: the note cannot take an edit now. Press Escape to drop it.")
    /// The Text tool and the box typed in place (#509).
    static let textTool = String(localized: "Text", comment: "Toolbar: the Text tool")
    static let textToolHint = String(
        localized: "Click on the page where the text goes, or drag to set its width. Escape ends the Text tool.")
    static let textBoxDraft = String(localized: "Text box", comment: "Accessibility label of a text box being typed")
    static let textBoxSize = String(localized: "Font size", comment: "The size control of a text box being typed")
    static let textBoxDoneHelp = String(
        localized: "Send the text box to the tablet. Command-Return or a click outside the box does the same.")
    static func fontSizeValue(_ size: Int) -> String {
        String(localized: "\(size) px", comment: "A text box font size in page pixels")
    }
    /// A picture placed on the page and sized in place before it is sent (#511).
    static let pictureWidth = String(
        localized: "Picture width", comment: "Accessibility label of the width in a placed picture's bar")
    static let insertPictureHelp = String(
        localized: "Send the picture to the tablet at this size. Return or a click outside it does the same.")
    static let pictureNotSent = String(
        localized: "The picture was not sent: the note cannot take an edit now. Press Escape to drop it.")
    static let placedPictureHint = String(
        localized:
            "Drag the picture to move it, or a handle to size it. It keeps its shape and is shown in the tablet's greys."
    )
    static let placedPicture = String(
        localized: "Placed picture", comment: "Accessibility label of a picture placed on the page")
    static let placedPictureKeys = String(
        localized:
            "Use a size handle to resize the picture. It keeps its shape and is shown in the tablet's greys. Press Return to insert it or Escape to cancel."
    )

    /// A placed picture's resize handle, for VoiceOver and the keyboard (#511).
    static func pictureHandle(_ handle: ResizeHandle) -> String {
        switch handle {
        case .topLeft: String(localized: "Top left size handle")
        case .top: String(localized: "Top size handle")
        case .topRight: String(localized: "Top right size handle")
        case .right: String(localized: "Right size handle")
        case .bottomRight: String(localized: "Bottom right size handle")
        case .bottom: String(localized: "Bottom size handle")
        case .bottomLeft: String(localized: "Bottom left size handle")
        case .left: String(localized: "Left size handle")
        }
    }

    // MARK: Insert › Shape (#350)

    /// A shape's name in Insert › Shape, as Pages and Keynote name theirs.
    static func shapeName(_ kind: ShapeKind) -> String {
        switch kind {
        case .line: String(localized: "Line")
        case .arrow: String(localized: "Arrow")
        case .rectangle: String(localized: "Rectangle")
        case .roundedRectangle: String(localized: "Rounded Rectangle")
        case .ellipse: String(localized: "Ellipse")
        case .triangle: String(localized: "Triangle")
        case .diamond: String(localized: "Diamond")
        }
    }

    static let insertShape = String(localized: "Shape")
    /// The toolbar's Markup items and their help (#460).
    static let insertShapeTool = String(localized: "Insert Shape")

    /// The bar over the pages while a shape waits for its drag.
    static func shapeHint(_ kind: ShapeKind) -> String {
        switch kind {
        case .line:
            String(
                localized: "Drag on the page to draw a line; hold Shift for 45° steps. Return puts one in the middle.")
        case .arrow:
            String(
                localized: "Drag on the page to draw an arrow; hold Shift for 45° steps. Return puts one in the middle."
            )
        case .rectangle:
            String(
                localized:
                    "Drag on the page to draw a rectangle; hold Shift for a square. Return puts one in the middle.")
        case .roundedRectangle:
            String(
                localized:
                    "Drag on the page to draw a rounded rectangle; hold Shift for a square. Return puts one in the middle."
            )
        case .ellipse:
            String(
                localized:
                    "Drag on the page to draw an ellipse; hold Shift for a circle. Return puts one in the middle.")
        case .triangle:
            String(
                localized:
                    "Drag on the page to draw a triangle; hold Shift to keep its box square. Return puts one in the middle."
            )
        case .diamond:
            String(
                localized:
                    "Drag on the page to draw a diamond; hold Shift to keep its box square. Return puts one in the middle."
            )
        }
    }

    static func cannotInsert(_ reason: String) -> String {
        String(localized: "The picture could not be inserted: \(reason)")
    }

    static func percentOfPage(_ share: Double) -> String {
        String(localized: "\(share.formatted(.percent.precision(.fractionLength(0)))) of the page's width")
    }

    // MARK: Cut, Copy and Paste of elements (#327)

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

/// The Keywords sidebar's words (#346).
nonisolated extension Copy {
    static let keywords = String(localized: "Keywords")
    static let noKeywordsTitle = String(localized: "No Keywords")

    static func keywordsPage(_ page: Int) -> String { String(localized: "Page \(page)") }

    static let noKeywordsNext = String(
        localized:
            "Type a keyword in the field below to add it to the page in view, or add one with the lasso on the tablet.")
    static let noKeywordsReadOnly = String(
        localized: "Add a keyword with the lasso on the tablet, then copy the note again.")

    static func addKeywordPrompt(_ page: Int) -> String { String(localized: "Add Keyword to Page \(page)") }

    static let keywordsFailedTitle = String(localized: "The Keywords cannot be read")
    static let keywordsFailedNext = String(localized: "The pages still show. Copy the note again to see its Keywords.")

    static func addKeywordHelp(_ page: Int) -> String {
        String(localized: "Adds a keyword to page \(page), the page in view. Press Return to add it.")
    }

    /// Why the add field is off: a Revert to Backup is running.
    static let keywordsWaitForRestore = String(localized: "A keyword can be added once the backup is put back.")
    /// The help of the mark on a keyword still on its way.
    static let keywordOnItsWay = String(localized: "On its way to the tablet")

    static func keywordOnItsWayLabel(_ text: String, _ page: Int, _ count: Int) -> String {
        String(localized: "\(text), page \(page) of \(count), on its way to the tablet")
    }

    static let addKeyword = String(localized: "Add Keyword")
    static let removeKeyword = String(localized: "Remove Keyword")

    static func keywordLabel(_ text: String, _ page: Int, _ count: Int) -> String {
        String(localized: "\(text), page \(page) of \(count)")
    }

    static func refusal(_ refusal: KeywordRefusal) -> String {
        switch refusal {
        case .empty: String(localized: "Type the keyword first.")
        case .tooLong: String(localized: "A keyword holds at most \(KeywordText.maxLength) characters.")
        case .lineBreak: String(localized: "A keyword holds one line.")
        }
    }

    // MARK: Settings › Tablet (#496), as the owner approved the screen (D124)

    /// The Settings window's title, the pane's name.
    static let tabletPane = String(localized: "Tablet")

    /// The label of one of Settings › Tablet's rows.
    static func tabletRow(_ row: TabletSettingsRow) -> String {
        switch row {
        case .connectWith: String(localized: "Connect with")
        case .whereEditsAreSaved: String(localized: "Where edits are saved")
        case .status: String(localized: "Status")
        case .needs: String(localized: "Needs")
        case .allows: String(localized: "Allows")
        case .speed: String(localized: "Speed")
        case .disk: String(localized: "Disk")
        case .deviceAccess: String(localized: "Device access")
        }
    }

    static func automatic(_ route: String) -> String { String(localized: "Automatic (\(route))") }

    /// Automatic's choice when no route is available.
    static let noRouteYet = String(localized: "no connection yet")

    /// The save place shown when no route can save an edit yet.
    static func noSavePlaceYet() -> String { String(localized: "Nowhere yet") }

    static let backupAlwaysKept = String(localized: "A backup of the note is always kept before an edit is saved.")

    /// The Disk row while the folders are measured, when one cannot be read, or with none.
    static func diskState(_ state: DiskState) -> String {
        switch state {
        case .measuring: String(localized: "Measuring…")
        case .unreadable: String(localized: "could not be measured")
        case .none: String(localized: "None")
        }
    }

    /// No route brings a note from the tablet: the same words as Open from Tablet's gate (#496).
    static let missingTitle = String(localized: "No connection to the tablet yet")
    static let missingNext = String(
        localized: "Note Editor needs a way to reach the tablet to bring a note from it. Choose one in Tablet Settings."
    )
    /// The pinned route opens notes on this Mac only (#496).
    static let pinnedMacOnlyTitle = String(localized: "This connection opens notes on this Mac only")
    static func pinnedMacOnlyNext(_ route: String) -> String {
        String(localized: "«\(route)» is chosen in Tablet Settings. Choose a connection that reaches the tablet.")
    }
    /// The button that opens Settings › Tablet.
    static let tabletSettings = String(localized: "Tablet Settings…")

    /// A route's name, keyed by its stable id; an id no adapter declares shows as itself.
    static func routeName(_ id: String) -> String {
        switch id {
        case "file": String(localized: "Note file on this Mac")
        case "advancedAdb": String(localized: "Advanced mode (cable or Wi-Fi)")
        case "browseAccess": String(localized: "Supernote Browse & Access (Wi-Fi)")
        case "deviceLink": String(localized: "Device Link plugin (Wi-Fi)")
        case "supernoteCloud": String(localized: "Supernote Cloud")
        default: id
        }
    }

    static func routeStatus(_ status: RouteStatus) -> String {
        switch status {
        case .available: String(localized: "On")
        case .stepMissing(let step): String(localized: "One step missing · \(requirement(step))")
        case .notBuilt: String(localized: "Off · not built yet")
        }
    }

    static func requirement(_ requirement: RouteRequirement) -> String {
        switch requirement {
        case .noteFileOnMac: String(localized: "a .note file on this Mac")
        case .sameWiFi: String(localized: "the same Wi-Fi as this Mac")
        case .browseAndAccessOn: String(localized: "Browse & Access turned on on the tablet")
        case .cloudAccount: String(localized: "a Supernote Cloud account")
        case .deviceLinkPlugin: String(localized: "the Device Link plugin on the tablet")
        case .sideloadingOn: String(localized: "Sideloading turned on on the tablet")
        case .cableOrWiFi: String(localized: "the USB cable or the same Wi-Fi")
        }
    }

    static func needs(_ requirements: [RouteRequirement]) -> String {
        requirements.map(requirement).joined(separator: ", ")
    }

    static func capability(_ capability: RouteCapability) -> String {
        switch capability {
        case .read: String(localized: "open notes")
        case .create: String(localized: "create notes")
        case .sendToTablet: String(localized: "send notes to the tablet")
        case .sendToMac: String(localized: "bring notes from the tablet")
        case .saveOnTablet: String(localized: "save edits on the tablet")
        case .saveOnMac: String(localized: "save edits on this Mac")
        case .saveInCloud: String(localized: "save edits in Supernote Cloud")
        }
    }

    static func allows(_ capabilities: [RouteCapability]) -> String {
        capabilities.map(capability).joined(separator: ", ")
    }

    static func speed(_ speed: RouteSpeed) -> String {
        switch speed {
        case .instant: String(localized: "Instant")
        case .cableOrWiFi: String(localized: "A few seconds per edit")
        case .wiFi: String(localized: "As fast as the Wi-Fi")
        case .internet: String(localized: "As fast as the internet")
        }
    }

    /// What a route keeps on disk and its measured size, keyed by the route's id.
    static func disk(_ id: String, _ size: String) -> String {
        switch id {
        case "file": String(localized: "Text index \(size)")
        case "advancedAdb": String(localized: "Copies from the tablet \(size)")
        default: size
        }
    }

    static func accessLevel(_ level: Int) -> String { String(localized: "Level \(level)") }

    /// A save place in the «Where edits are saved» picker.
    static func savePlace(_ place: RouteCapability) -> String {
        switch place {
        case .saveOnMac: String(localized: "On this Mac")
        case .saveInCloud: String(localized: "In Supernote Cloud")
        default: String(localized: "On the tablet")
        }
    }

    static func savePlaceNotBuilt(_ place: RouteCapability) -> String {
        String(localized: "\(savePlace(place)) (not built yet)")
    }
}

/// The Style inspector's words (#510): a selection's stroke and fill, as Keynote's Format › Style.
nonisolated extension Copy {
    static let showStyle = String(localized: "Show Style", comment: "View menu item that shows the Style inspector")
    static let hideStyle = String(localized: "Hide Style", comment: "View menu item that hides the Style inspector")
    static let style = String(localized: "Style", comment: "The Style inspector's title")
    static let styleSelection = String(localized: "Selection", comment: "Style inspector section")
    static let styleStroke = String(localized: "Stroke", comment: "Style inspector section")
    static let styleFill = String(localized: "Fill", comment: "Style inspector section")
    static let styleColour = String(localized: "Colour", comment: "Style inspector control")
    static let styleWidth = String(localized: "Width", comment: "Style inspector control")
    static let styleLine = String(localized: "Line", comment: "Style inspector control")
    static let styleFillKind = String(localized: "Fill type", comment: "Style inspector control")
    static let styleDirection = String(localized: "Direction", comment: "Style inspector control of a hatch")
    static let styleDensity = String(localized: "Density", comment: "Style inspector control of a hatch")
    static let styleAddFill = String(localized: "Add Fill", comment: "Style inspector button")
    static let styleMixed = String(localized: "Mixed", comment: "A Style inspector value the selection does not share")
    static let styleApplyLine = String(localized: "Apply Pattern", comment: "The Line control's menu")
    static let styleLineHelp = String(
        localized: "Cuts the selected strokes into the pattern's pieces. Undo makes them one solid stroke again.")
    static let styleNoValue = String(localized: "None", comment: "A Style inspector value with no stroke selected")
    static let styleFillColour = String(localized: "Fill Colour", comment: "Style inspector control")
    static let styleNothing = String(localized: "Select strokes on the page to change their style.")
    static let styleNoClosed = String(localized: "A fill goes inside a closed shape: select one whose ends meet.")
    static let styleWarnTitle = String(localized: "Change the strokes in place?")
    static let styleWarnMessage = String(
        localized:
            "The tablet changes a stroke's colour or width in place, which clears the tablet's own undo history for this note. Undo in Note Editor still puts the strokes back."
    )
    static func styleWarnConfirm(_ kind: Restyle.Kind) -> String {
        if case .width = kind { String(localized: "Change Width") } else { String(localized: "Change Colour") }
    }
    static let styleDensityHelp = String(localized: "The share of the shape the hatch lines cover.")
    static func styleSummary(strokes: Int, skipped: Int) -> String {
        let ink =
            strokes == 1
            ? String(localized: "1 stroke")
            : String(localized: "\(strokes) strokes", comment: "Style inspector selection")
        let other =
            skipped == 1
            ? String(localized: "1 text box or picture, left as it is")
            : String(localized: "\(skipped) text boxes or pictures, left as they are")
        switch (strokes, skipped) {
        case (0, 0): return String(localized: "Nothing selected")
        case (_, 0): return ink
        case (0, _): return other
        default: return String(localized: "\(ink); \(other)", comment: "Style inspector selection: strokes; others")
        }
    }
    static func styleWidthValue(_ thickness: Int, unitsPerPixel: Int) -> String {
        let pixels = Double(thickness) / Double(unitsPerPixel)
        return String(
            localized: "\(pixels.formatted(.number.precision(.fractionLength(0...1)))) px",
            comment: "A pen width in page pixels")
    }
    static func styleDensityValue(_ density: Int) -> String {
        (Double(density) / 100).formatted(.percent)
    }
    static func tone(_ tone: PenTone) -> String {
        switch tone {
        case .black: String(localized: "Black", comment: "Pen tone")
        case .darkGrey: String(localized: "Dark Grey", comment: "Pen tone")
        case .grey: String(localized: "Light Grey", comment: "Pen tone")
        case .white: String(localized: "White", comment: "Pen tone")
        }
    }
    static func linePattern(_ pattern: LinePattern) -> String {
        switch pattern {
        case .solid: String(localized: "Solid", comment: "Line pattern or fill type")
        case .dashed: String(localized: "Dashed")
        case .longDashes: String(localized: "Long Dashes")
        case .dotted: String(localized: "Dotted")
        case .dashDot: String(localized: "Dash Dot")
        }
    }
    static func fillKind(_ kind: FillKind) -> String {
        switch kind {
        case .solid: String(localized: "Solid", comment: "Line pattern or fill type")
        case .hatch: String(localized: "Hatch", comment: "Fill type")
        }
    }
    static func hatchDirection(_ direction: HatchDirection) -> String {
        switch direction {
        case .forward: String(localized: "Forward (/)", comment: "Hatch direction")
        case .backward: String(localized: "Backward (\\)", comment: "Hatch direction")
        }
    }
}
