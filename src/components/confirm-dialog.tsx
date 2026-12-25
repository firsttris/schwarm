import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { confirmStore } from "@/lib/confirm";
import { m } from "@/paraglide/messages.js";

/** The question before deleting something (src/lib/confirm.ts). */
export function ConfirmDialog() {
  const { open, question } = confirmStore.use();
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && confirmStore.set((s) => ({ ...s, open: false }))}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">{question?.title}</AlertDialogTitle>
          <AlertDialogDescription className="max-h-[50vh] overflow-y-auto break-words">
            {question?.text}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.cancel()}</AlertDialogCancel>
          {question?.other && (
            <AlertDialogAction variant="outline" onClick={question.other.onSelect}>
              {question.other.action}
            </AlertDialogAction>
          )}
          <AlertDialogAction variant="destructive" onClick={() => question?.onConfirm()}>
            {question?.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
