import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import {
  CalendarDays,
  Sprout,
  Hourglass,
  CalendarCheck,
  CalendarRange,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FormChoiceGroup } from "@/components/ui/FormChoiceGroup";
import { FormDateField } from "@/components/ui/FormDateField";
import { FormTextField } from "@/components/ui/FormTextField";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useLocalDate } from "@/hooks/useLocalDate";
import { fromIsoDate } from "@/lib/dates";
import { makeStyles } from "@/lib/make-styles";
import {
  calculatePregnancyDating,
  type DatingInput,
} from "@/lib/pregnancy-dating";
import { formatGestationalAge } from "@/lib/pregnancy-record";
import { fontFamilies } from "@/lib/themes";

const weekTicks = Array.from({ length: 41 }, (_, week) => week);

/** Places today's gestational age on the dating scale between LMP and the estimated due date. */
function WeekScale({ age }: { age?: number }) {
  const styles = useStyles();
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.ruler}>
        {weekTicks.map((week) => (
          <View
            key={week}
            style={[styles.tick, week % 5 === 0 && styles.majorTick]}
          />
        ))}
        {age !== undefined && age <= 280 && (
          <View style={[styles.marker, { left: `${(age / 280) * 100}%` }]} />
        )}
      </View>
      <View style={styles.scaleLabels}>
        <Text style={styles.scaleLabel}>0 weeks</Text>
        <Text style={styles.scaleLabel}>20</Text>
        <Text style={styles.scaleLabel}>40 weeks</Text>
      </View>
    </View>
  );
}

const choices = ["edd", "lmp", "age"] as const;
const labels = { edd: "Due date", lmp: "Last period", age: "Gestational age" };
const dateLabels = { edd: "Estimated due date", lmp: "Last menstrual period" };

type ResultCardProps = {
  label: string;
  value: string;
  icon: ReactNode;
  children?: ReactNode;
};

/** Uses the same read-only presentation for each derived value. */
function ResultCard({ label, value, icon, children }: ResultCardProps) {
  const styles = useStyles();
  return (
    <View style={styles.resultCard}>
      {icon}
      <View style={styles.part}>
        <Text style={styles.kicker}>{label}</Text>
        <Text header style={styles.resultValue}>
          {value}
        </Text>
        {children}
      </View>
    </View>
  );
}

function formatDate(date: string) {
  return fromIsoDate(date).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/** The Tools tab opens directly into the launch calculator. Each edit becomes the source of the calculation. */
export default function ToolsScreen() {
  // Hooks
  const styles = useStyles();
  const today = useLocalDate();

  // Component state
  const [input, setInput] = useState<DatingInput>({ field: "edd", date: "" });

  // Derived state
  const result = calculatePregnancyDating(input, today);
  const age = result?.ageDays;
  const weeks =
    age !== undefined && age >= 0 ? String(Math.floor(age / 7)) : "";
  const days = age !== undefined && age >= 0 ? String(age % 7) : "";
  const iconColor = styles.resultValue.color;
  let ageDisplay = "—";
  if (age !== undefined) {
    ageDisplay =
      age < 0
        ? `LMP in ${-age} ${age === -1 ? "day" : "days"}`
        : formatGestationalAge(age);
  }

  /** Starts the new input from its calculated value when it can be represented. */
  function chooseField(field: DatingInput["field"] | undefined) {
    if (!field || field === input.field) return;
    setInput(
      field === "age"
        ? { field, weeks, days }
        : { field, date: result?.[field] ?? "" },
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        alwaysBounceVertical={false}
        overScrollMode="auto"
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.dateLine}>
            <CalendarDays size={15} color={styles.asOf.color} />
            <Text style={styles.asOf}>As of {formatDate(today)}</Text>
          </View>
          <Text header accessibilityRole="header" style={styles.title}>
            Pregnancy dating
          </Text>
        </View>
        <View style={styles.body}>
          <View style={styles.inputs}>
            <FormChoiceGroup
              label="What do you know?"
              values={choices}
              value={input.field}
              variant="filled"
              allowDeselect={false}
              getLabel={(field) => labels[field]}
              onChange={chooseField}
            />
            <View style={styles.divider} />
            <View style={styles.inputSlot}>
              {input.field !== "age" ? (
                <FormDateField
                  key={input.field}
                  variant="filled"
                  placeholder="Choose date"
                  confirmInitialDate
                  label={dateLabels[input.field]}
                  value={input.date || undefined}
                  error={result?.errors?.[input.field]}
                  onChange={(date) =>
                    setInput({ field: input.field, date: date ?? "" })
                  }
                />
              ) : (
                <View style={styles.ageFields}>
                  <View style={styles.part}>
                    <FormTextField
                      label="Weeks"
                      placeholder={age !== undefined ? "0" : "—"}
                      keyboardType="number-pad"
                      value={input.weeks}
                      error={result?.errors?.weeks}
                      onChangeText={(weeks) => setInput({ ...input, weeks })}
                    />
                  </View>
                  <View style={styles.part}>
                    <FormTextField
                      label="Days"
                      placeholder={age !== undefined ? "0" : "—"}
                      keyboardType="number-pad"
                      value={input.days}
                      error={result?.errors?.days}
                      onChangeText={(days) => setInput({ ...input, days })}
                    />
                  </View>
                  {result !== undefined && (
                    <Button
                      title="Reset"
                      variant="ghost"
                      size="compact"
                      style={styles.reset}
                      onPress={() =>
                        setInput({ field: "age", weeks: "", days: "" })
                      }
                    />
                  )}
                </View>
              )}
            </View>
          </View>
          <Text header accessibilityRole="header" style={styles.resultsHeading}>
            Results
          </Text>
          {input.field !== "edd" && (
            <ResultCard
              label={dateLabels.edd}
              value={result?.edd ? formatDate(result.edd) : "—"}
              icon={<CalendarCheck size={22} color={iconColor} />}
            />
          )}
          {input.field !== "lmp" && (
            <ResultCard
              label={dateLabels.lmp}
              value={result?.lmp ? formatDate(result.lmp) : "—"}
              icon={<CalendarRange size={22} color={iconColor} />}
            />
          )}
          <ResultCard
            label="Estimated conception date"
            value={result?.conception ? formatDate(result.conception) : "—"}
            icon={<Sprout size={22} color={iconColor} />}
          >
            <Text style={styles.note}>Estimated as 14 days after LMP.</Text>
          </ResultCard>
          {input.field !== "age" && (
            <ResultCard
              label={
                age !== undefined && age < 0
                  ? "Time until last menstrual period"
                  : "Gestational age today"
              }
              value={ageDisplay}
              icon={<Hourglass size={22} color={iconColor} />}
            >
              {(age === undefined || age >= 0) && <WeekScale age={age} />}
            </ResultCard>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  scroll: { flex: 1 },
  content: { flexGrow: 1, padding: 14, gap: 10 },
  hero: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: theme.primary,
  },
  dateLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  asOf: { fontSize: 13, color: theme.primaryForeground },
  title: { fontSize: 38, color: theme.primaryForeground },
  ruler: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 12,
  },
  tick: {
    height: 7,
    width: 1,
    backgroundColor: theme.primary,
    opacity: 0.5,
  },
  majorTick: { height: 14, opacity: 1 },
  marker: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: -4,
    top: -7,
    backgroundColor: theme.primary,
  },
  scaleLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  scaleLabel: { color: theme.primary, fontSize: 11 },
  body: { flexGrow: 1, gap: 8 },
  resultsHeading: { fontSize: 22, color: theme.primary },
  inputSlot: { minHeight: 65, justifyContent: "center" },
  reset: { alignSelf: "flex-end" },
  inputs: {
    padding: 14,
    gap: 7,
    backgroundColor: theme.card,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: 16,
  },
  divider: { height: 1, backgroundColor: theme.border, marginVertical: 3 },
  ageFields: { flexDirection: "row", gap: 12 },
  part: { flex: 1 },
  resultCard: {
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    gap: 12,
  },
  kicker: {
    color: theme.accentForeground,
    fontSize: 14,
    fontFamily: fontFamilies.base.semiBold,
  },
  resultValue: { fontSize: 27, marginTop: 5, color: theme.primary },
  note: { fontSize: 13, color: theme.mutedForeground, marginTop: 4 },
}));
