import { useMemo, useRef, useState } from "react";

import { ClientForm } from "@/components/ClientForm";
import { SlideUpScreen } from "@/components/ui/SlideUpScreen";
import { getDb } from "@/db";
import { clients } from "@/db/schema";
import { useSlideUpScreen } from "@/hooks/useSlideUpScreen";
import {
  buildClientInsert,
  initialClientFormValues,
  type ClientFormErrors,
  type ClientFormValues,
} from "@/lib/client-form";
import {
  PregnancyCountError,
  createClientWithHistory,
} from "@/lib/client-history";
import { showErrorToast, showSuccessToast } from "@/lib/toast";

/** Creates a client and any pregnancy history entered with the form. */
export default function NewClientScreen() {
  // Hooks
  const db = getDb();

  // Lifecycle refs
  const pending = useRef(false);

  // Form state
  const [values, setValues] = useState<ClientFormValues>(
    initialClientFormValues,
  );
  const [errors, setErrors] = useState<ClientFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Derived state
  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialClientFormValues),
    [values],
  );
  const sheet = useSlideUpScreen({
    shouldConfirmDismiss: isDirty,
    confirmation: {
      title: "Discard this client?",
      message: "Your changes have not been saved.",
    },
  });

  /** Updates the draft and clears the previous field error. */
  function changeValue<K extends keyof ClientFormValues>(
    field: K,
    value: ClientFormValues[K],
  ) {
    const nextValue = value === "" ? undefined : value;
    setValues((current) => ({ ...current, [field]: nextValue }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  /** Validates and saves the draft before dismissing the sheet. */
  async function submit() {
    if (pending.current) return;
    const result = buildClientInsert(values);
    if (!result.success) {
      setErrors(result.errors);
      showErrorToast(
        "Review highlighted fields",
        "Correct the highlighted fields and try again.",
      );
      return;
    }

    pending.current = true;
    setIsSubmitting(true);
    setErrors({});
    try {
      if (result.counts.gravida)
        await createClientWithHistory(result.data, result.counts);
      else await db.insert(clients).values(result.data);
      showSuccessToast("Client added", "The client record is ready.");
      sheet.dismiss();
    } catch (error) {
      pending.current = false;
      if (error instanceof PregnancyCountError)
        setErrors({ gravida: error.message });
      showErrorToast(
        "Couldn't add client",
        "Your entries are still here. Please try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <SlideUpScreen controller={sheet}>
      <ClientForm
        errors={errors}
        isSubmitting={isSubmitting}
        mode="create"
        onCancel={sheet.requestDismiss}
        onChange={changeValue}
        onSubmit={submit}
        presentation="bottom-sheet"
        values={values}
      />
    </SlideUpScreen>
  );
}
