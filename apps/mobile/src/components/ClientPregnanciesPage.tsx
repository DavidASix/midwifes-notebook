import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import {
  BottomSheetScrollView,
  type BottomSheetScrollViewMethods,
} from "@gorhom/bottom-sheet";
import { and, desc, eq, isNull } from "drizzle-orm";
import { router, useFocusEffect } from "expo-router";
import { Baby, ChevronRight, Plus } from "lucide-react-native";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getDb } from "@/db";
import {
  pregnancies,
  pregnanciesSchema,
  type PregnancyRecord,
} from "@/db/schema";
import {
  formatPregnancyOutcome,
  formatPregnancyStatus,
  feedingTypeLabels,
  formatGestationalAge,
  getBabyAgeInDays,
  getPregnancyRecordsRevision,
  getEventDateLabel,
} from "@/lib/pregnancy-record";
import { currentPregnancy } from "@/lib/client-pregnancies";
import { makeStyles } from "@/lib/make-styles";
import { formatTimestamp } from "@/lib/dates";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize } from "@/lib/themes";

type PregnanciesLoadState =
  | { status: "loading" }
  | { status: "loaded"; pregnancies: PregnancyRecord[] }
  | { status: "error" };

/** Pairs a clinical label with its value in the pregnancy record grid. */
function Detail({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

type ClientPregnanciesPageProps = {
  active: boolean;
  clientId: number;
  width: number;
  targetId?: number | null;
};

/** Loads and displays one client's active pregnancy records inside Client Detail. */
export function ClientPregnanciesPage({
  active,
  clientId,
  width,
  targetId,
}: ClientPregnanciesPageProps) {
  // Hooks
  const styles = useStyles();
  const theme = useTheme();

  // Refs for lifecycle management
  const scrollRef = useRef<BottomSheetScrollViewMethods>(null);
  const lastTarget = useRef<number | null>(null);
  const requestVersion = useRef(0);
  const lastRequestedRevision = useRef<number | null>(null);

  // Component state
  const [loadState, setLoadState] = useState<PregnanciesLoadState>({
    status: "loading",
  });

  /** Loads active records newest first and ignores results superseded by a newer request or focus change. */
  const loadPregnancies = useCallback(async () => {
    const version = ++requestVersion.current;
    const revision = getPregnancyRecordsRevision(clientId);
    // An interrupted query must remain eligible for a reload on the next focus.
    lastRequestedRevision.current = null;
    setLoadState({ status: "loading" });
    try {
      const rows = await getDb()
        .select()
        .from(pregnancies)
        .where(
          and(
            eq(pregnancies.clientId, clientId),
            isNull(pregnancies.deletedAt),
          ),
        )
        .orderBy(desc(pregnancies.createdAt), desc(pregnancies.id));
      if (version !== requestVersion.current) return;
      const parsed = z.array(pregnanciesSchema).safeParse(rows);
      lastRequestedRevision.current = revision;
      setLoadState(
        parsed.success
          ? { status: "loaded", pregnancies: parsed.data }
          : { status: "error" },
      );
    } catch {
      if (version === requestVersion.current) {
        lastRequestedRevision.current = revision;
        setLoadState({ status: "error" });
      }
    }
  }, [clientId]);

  useFocusEffect(
    useCallback(() => {
      const currentRevision = getPregnancyRecordsRevision(clientId);
      if (active && lastRequestedRevision.current !== currentRevision) {
        void loadPregnancies();
      }
      return () => {
        requestVersion.current += 1;
      };
    }, [active, clientId, loadPregnancies]),
  );

  const current =
    loadState.status === "loaded"
      ? currentPregnancy(loadState.pregnancies)
      : undefined;
  return (
    <BottomSheetScrollView
      ref={scrollRef}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      style={{ width }}
    >
      <View style={styles.toolbar}>
        <View>
          <Text header style={styles.heading}>
            Pregnancy records
          </Text>
          <Text style={styles.subheading}>Newest first</Text>
        </View>
        <Button
          icon={<Plus color={theme.primaryForeground} size={17} />}
          onPress={() => router.push(`/clients/${clientId}/pregnancies/new`)}
          size="compact"
          title="Add pregnancy"
        />
      </View>

      {loadState.status === "loading" && (
        <View style={styles.state}>
          <ActivityIndicator color={theme.primary} />
          <Text style={styles.stateCopy}>Loading pregnancy records…</Text>
        </View>
      )}
      {loadState.status === "error" && (
        <View style={styles.state}>
          <Text header style={styles.stateTitle}>
            Couldn’t load pregnancy records
          </Text>
          <Text style={styles.stateCopy}>
            Check the database and try again.
          </Text>
          <Button onPress={() => void loadPregnancies()} title="Retry" />
        </View>
      )}
      {loadState.status === "loaded" && loadState.pregnancies.length === 0 && (
        <View style={styles.state}>
          <View style={styles.emptyIcon}>
            <Baby color={theme.primary} size={25} />
          </View>
          <Text header style={styles.stateTitle}>
            No pregnancy records yet
          </Text>
          <Text style={styles.stateCopy}>
            Add a record when there are details to keep with this client.
          </Text>
        </View>
      )}
      {loadState.status === "loaded" && loadState.pregnancies.length > 0 && (
        <>
          <View style={styles.list} />
          {loadState.pregnancies.map((pregnancy) => {
            const isCurrent = pregnancy.id === current?.id;
            const status = formatPregnancyStatus(pregnancy, isCurrent);
            const age = getBabyAgeInDays(pregnancy);
            const card = (
              <Button
                accessibilityLabel={`Open ${pregnancy.name || "pregnancy record"}, ${status}`}
                key={pregnancy.id}
                onPress={() =>
                  router.push(
                    `/clients/${clientId}/pregnancies/${pregnancy.id}`,
                  )
                }
                size="bare"
                style={styles.row}
                variant="ghost"
              >
                <View style={styles.rowCopy}>
                  <Text style={isCurrent ? styles.currentBadge : styles.status}>
                    {status}
                  </Text>
                  <Text numberOfLines={1} style={styles.name}>
                    {pregnancy.name || "Pregnancy record"}
                  </Text>
                  <Text style={styles.timestamp}>
                    Created {formatTimestamp(pregnancy.createdAt)}
                  </Text>
                  <View style={styles.details}>
                    <Detail
                      label="Outcome"
                      value={formatPregnancyOutcome(pregnancy.outcome)}
                    />
                    {pregnancy.estimatedDeliveryDate && (
                      <Detail
                        label="Estimated delivery"
                        value={pregnancy.estimatedDeliveryDate}
                      />
                    )}
                    {pregnancy.actualDeliveryDate && (
                      <Detail
                        label="Actual delivery"
                        value={pregnancy.actualDeliveryDate}
                      />
                    )}
                    {pregnancy.eventDate && (
                      <Detail
                        label={getEventDateLabel(pregnancy.outcome)}
                        value={pregnancy.eventDate}
                      />
                    )}
                    {age != null && (
                      <Detail
                        label="Age"
                        value={`${age} ${age === 1 ? "day" : "days"}`}
                      />
                    )}
                    {pregnancy.sex && (
                      <Detail
                        label="Sex"
                        value={
                          pregnancy.sex === "male"
                            ? "Male"
                            : pregnancy.sex === "female"
                              ? "Female"
                              : "Unknown"
                        }
                      />
                    )}
                    {pregnancy.birthWeightGrams != null && (
                      <Detail
                        label="Weight"
                        value={`${pregnancy.birthWeightGrams} g`}
                      />
                    )}
                    {pregnancy.gestationalAgeDays != null && (
                      <Detail
                        label="Gestational age"
                        value={formatGestationalAge(
                          pregnancy.gestationalAgeDays,
                        )}
                      />
                    )}
                    {pregnancy.bloodType && (
                      <Detail label="Blood type" value={pregnancy.bloodType} />
                    )}
                    {pregnancy.feedingType && (
                      <Detail
                        label="Feeding type"
                        value={feedingTypeLabels[pregnancy.feedingType]}
                      />
                    )}
                  </View>
                  {pregnancy.riskFactors && (
                    <View style={styles.riskFactors}>
                      <Text style={styles.detailLabel}>Risk factors</Text>
                      <Text numberOfLines={3} style={styles.riskPreview}>
                        {pregnancy.riskFactors}
                      </Text>
                    </View>
                  )}
                </View>
                <ChevronRight color={theme.mutedForeground} size={20} />
              </Button>
            );
            if (pregnancy.id !== targetId) return card;
            return (
              <View
                key={pregnancy.id}
                onLayout={({ nativeEvent }) => {
                  if (lastTarget.current === targetId) return;
                  lastTarget.current = targetId;
                  scrollRef.current?.scrollTo({
                    y: nativeEvent.layout.y,
                    animated: false,
                  });
                }}
              >
                {card}
              </View>
            );
          })}
        </>
      )}
    </BottomSheetScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 32 },
  toolbar: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heading: {
    color: theme.foreground,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize.xl,
  },
  subheading: {
    marginTop: 1,
    color: theme.mutedForeground,
    fontSize: fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  list: { marginTop: 15, borderTopWidth: 1, borderTopColor: theme.border },
  row: {
    paddingVertical: 15,
    paddingHorizontal: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
    borderRadius: 0,
  },
  rowCopy: { flex: 1, alignItems: "flex-start", gap: 5 },
  name: {
    width: "100%",
    color: theme.foreground,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize.lg,
  },
  currentBadge: {
    color: theme.primary,
    backgroundColor: theme.accent,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
    fontFamily: fontFamilies.base.bold,
    fontSize: fontSize.xs,
  },
  status: { color: theme.mutedForeground, fontSize: fontSize.xs },
  timestamp: { color: theme.mutedForeground, fontSize: fontSize.xs },
  details: { width: "100%", flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  detail: { width: "50%", paddingRight: 8, gap: 1 },
  detailLabel: {
    color: theme.mutedForeground,
    fontFamily: fontFamilies.base.bold,
    fontSize: fontSize.xs,
    textTransform: "uppercase",
  },
  detailValue: {
    color: theme.foreground,
    fontSize: fontSize.sm,
    lineHeight: 19,
  },
  riskFactors: { width: "100%", gap: 2, paddingTop: 2 },
  riskPreview: {
    color: theme.foreground,
    fontSize: fontSize.sm,
    lineHeight: 19,
  },
  state: {
    minHeight: 310,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
    backgroundColor: theme.accent,
  },
  stateTitle: {
    color: theme.primary,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize.xl,
    textAlign: "center",
  },
  stateCopy: {
    maxWidth: 280,
    color: theme.mutedForeground,
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: "center",
  },
}));
