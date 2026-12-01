import { stackHeaderOptions } from "@/components/ui/PageHeader";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import { and, eq, isNull } from "drizzle-orm";
import {
  router,
  Stack,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";

import { PregnancyForm } from "@/components/PregnancyForm";
import { StateView } from "@/components/ui/StateView";
import { getDb } from "@/db";
import { pregnancies, pregnanciesSchema } from "@/db/schema";
import {
  pregnancyToFormValues,
  buildPregnancyUpdate,
  initialPregnancyFormValues,
  type PregnancyFormErrors,
  type PregnancyFormValues,
} from "@/lib/pregnancy-form";
import { makeStyles } from "@/lib/make-styles";
import { markPregnancyRecordsChanged } from "@/lib/pregnancy-record";
import { parsePositiveIntegerRouteParam } from "@/lib/route-params";
import { useTheme } from "@/lib/theme-context";
import { showErrorToast, showSuccessToast } from "@/lib/toast";

type PregnancyLoadState =
  | { status: "loading" }
  | { status: "loaded"; baseline: PregnancyFormValues }
  | { status: "invalid" }
  | { status: "missing" }
  | { status: "error" };

/** Edits and archives one client-owned pregnancy record while protecting changes. */
export default function EditPregnancyScreen() {
  // Hooks
  const db = getDb();
  const styles = useStyles();
  const theme = useTheme();
  const navigation = useNavigation();

  // URL state
  const { id: routeId, pregnancyId: routePregnancyId } = useLocalSearchParams<{
    id?: string | string[];
    pregnancyId?: string | string[];
  }>();
  const clientId = parsePositiveIntegerRouteParam(routeId);
  const pregnancyId = parsePositiveIntegerRouteParam(routePregnancyId);

  // Refs for lifecycle management
  const leavingAllowed = useRef(false);
  const confirmationOpen = useRef(false);
  const mutationPending = useRef(false);
  const pendingNavigationAction =
    useRef<Parameters<typeof navigation.dispatch>[0]>(null);

  // Component state
  const [loadState, setLoadState] = useState<PregnancyLoadState>(() =>
    clientId == null || pregnancyId == null
      ? { status: "invalid" }
      : { status: "loading" },
  );
  const [values, setValues] = useState<PregnancyFormValues>(
    initialPregnancyFormValues,
  );
  const [errors, setErrors] = useState<PregnancyFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  // Derived state
  const isMutationPending = isSubmitting || isArchiving;
  const isDirty = useMemo(
    () =>
      loadState.status === "loaded" &&
      JSON.stringify(values) !== JSON.stringify(loadState.baseline),
    [loadState, values],
  );

  /** Loads and validates the client-owned record before initializing the editable baseline. */
  const loadPregnancy = useCallback(async () => {
    if (clientId == null || pregnancyId == null) {
      setLoadState({ status: "invalid" });
      return;
    }
    setLoadState({ status: "loading" });
    try {
      const rows = await db
        .select()
        .from(pregnancies)
        .where(
          and(
            eq(pregnancies.id, pregnancyId),
            eq(pregnancies.clientId, clientId),
            isNull(pregnancies.deletedAt),
          ),
        )
        .limit(1);
      if (!rows[0]) {
        setLoadState({ status: "missing" });
        return;
      }
      const parsed = pregnanciesSchema.safeParse(rows[0]);
      if (!parsed.success) {
        setLoadState({ status: "error" });
        return;
      }
      const baseline = pregnancyToFormValues(parsed.data);
      setValues(baseline);
      setErrors({});
      setLoadState({ status: "loaded", baseline });
    } catch {
      setLoadState({ status: "error" });
    }
  }, [pregnancyId, clientId, db]);

  useEffect(() => {
    void loadPregnancy();
  }, [loadPregnancy]);

  /** Confirms draft loss once and resumes the original navigation action when approved. */
  const confirmDiscard = useCallback(() => {
    if (confirmationOpen.current) return;
    confirmationOpen.current = true;
    const closeConfirmation = () => {
      confirmationOpen.current = false;
      pendingNavigationAction.current = null;
    };
    Alert.alert(
      "Discard your changes?",
      "Your unsaved pregnancy record edits will be lost.",
      [
        { text: "Keep editing", style: "cancel", onPress: closeConfirmation },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => {
            const action = pendingNavigationAction.current;
            leavingAllowed.current = true;
            closeConfirmation();
            if (action) navigation.dispatch(action);
            else router.back();
          },
        },
      ],
      { cancelable: true, onDismiss: closeConfirmation },
    );
  }, [navigation]);

  /** Blocks departure during persistence and confirms leaving when edits are unsaved. */
  const requestLeave = useCallback(() => {
    if (mutationPending.current) return;
    if (isDirty) confirmDiscard();
    else router.back();
  }, [confirmDiscard, isDirty]);

  useEffect(
    () =>
      navigation.addListener("beforeRemove", (event) => {
        if (leavingAllowed.current) return;
        if (mutationPending.current) {
          event.preventDefault();
          return;
        }
        if (!isDirty) return;
        event.preventDefault();
        pendingNavigationAction.current = event.data.action;
        confirmDiscard();
      }),
    [confirmDiscard, isDirty, navigation],
  );

  /** Updates an editable field and clears its previous validation error while mutations are idle. */
  function changeValue<K extends keyof PregnancyFormValues>(
    field: K,
    value: PregnancyFormValues[K],
  ) {
    if (mutationPending.current) return;
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  /** Validates and persists the draft, retaining entered values after a failed save. */
  async function submit() {
    if (clientId == null || pregnancyId == null || mutationPending.current)
      return;
    if (!isDirty) {
      router.back();
      return;
    }
    const result = buildPregnancyUpdate(values);
    if (!result.success) {
      setErrors(result.errors);
      showErrorToast(
        "Check pregnancy record",
        "Correct the highlighted details and try again.",
      );
      return;
    }
    if (loadState.status !== "loaded") return;
    const baseline = buildPregnancyUpdate(loadState.baseline);
    if (
      baseline.success &&
      JSON.stringify(result.data) === JSON.stringify(baseline.data)
    ) {
      leavingAllowed.current = true;
      router.back();
      return;
    }
    mutationPending.current = true;
    setIsSubmitting(true);
    setErrors({});
    try {
      const rows = await db
        .update(pregnancies)
        .set({
          ...result.data,
          fromCounts: false,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(pregnancies.id, pregnancyId),
            eq(pregnancies.clientId, clientId),
            isNull(pregnancies.deletedAt),
          ),
        )
        .returning();
      if (!pregnanciesSchema.safeParse(rows[0]).success) {
        throw new Error("Pregnancy update returned no valid record");
      }
      leavingAllowed.current = true;
      markPregnancyRecordsChanged(clientId);
      showSuccessToast("Pregnancy record updated", "Changes were saved.");
      router.back();
    } catch {
      showErrorToast(
        "Couldn’t save pregnancy record",
        "Your entries are still here. Please try again.",
      );
      mutationPending.current = false;
      setIsSubmitting(false);
    }
  }

  /** Requests confirmation before hiding the stored pregnancy record. */
  function requestArchive() {
    if (mutationPending.current) return;
    Alert.alert(
      "Delete this pregnancy record?",
      "It will be hidden from the client record but remain stored locally.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete record",
          style: "destructive",
          onPress: () => void archivePregnancy(),
        },
      ],
    );
  }

  /** Soft-deletes the scoped record with matching timestamps and leaves only after a valid result. */
  async function archivePregnancy() {
    if (clientId == null || pregnancyId == null || mutationPending.current)
      return;
    mutationPending.current = true;
    setIsArchiving(true);
    const timestamp = new Date().toISOString();
    try {
      const rows = await db
        .update(pregnancies)
        .set({ deletedAt: timestamp, updatedAt: timestamp })
        .where(
          and(
            eq(pregnancies.id, pregnancyId),
            eq(pregnancies.clientId, clientId),
            isNull(pregnancies.deletedAt),
          ),
        )
        .returning();
      const parsed = pregnanciesSchema.safeParse(rows[0]);
      if (!parsed.success || parsed.data.deletedAt !== timestamp) {
        throw new Error("Pregnancy archive returned no valid record");
      }
      leavingAllowed.current = true;
      markPregnancyRecordsChanged(clientId);
      showSuccessToast(
        "Pregnancy record deleted",
        "The record remains stored locally.",
      );
      router.back();
    } catch {
      showErrorToast(
        "Couldn’t delete pregnancy record",
        "The record and your unsaved entries are still here. Please try again.",
      );
      mutationPending.current = false;
      setIsArchiving(false);
    }
  }

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          ...stackHeaderOptions("Pregnancy record"),
          gestureEnabled: !isDirty && !isMutationPending,
        }}
      />

      {loadState.status === "loading" && (
        <StateView message="Loading pregnancy record…">
          <ActivityIndicator color={theme.primary} />
        </StateView>
      )}
      {loadState.status === "invalid" && (
        <StateView
          action={() => router.back()}
          actionLabel="Go back"
          message="This link does not contain valid record numbers."
          title="Invalid pregnancy record"
        />
      )}
      {loadState.status === "missing" && (
        <StateView
          action={() => router.back()}
          actionLabel="Go back"
          message="This pregnancy record may have been deleted."
          title="Pregnancy record not found"
        />
      )}
      {loadState.status === "error" && (
        <StateView
          action={() => void loadPregnancy()}
          actionLabel="Retry"
          message="Check the database and try again."
          title="Couldn’t load pregnancy record"
        />
      )}
      {loadState.status === "loaded" && (
        <PregnancyForm
          errors={errors}
          isArchiving={isArchiving}
          isSubmitting={isSubmitting}
          mode="edit"
          onArchive={requestArchive}
          onCancel={requestLeave}
          onChange={changeValue}
          onSubmit={submit}
          values={values}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { flex: 1, backgroundColor: theme.background },
}));
