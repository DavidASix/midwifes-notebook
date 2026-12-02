import { router, Tabs } from "expo-router";
import { Settings } from "lucide-react-native";
import { useCallback, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { DonutChart } from "react-native-chart-kit/v2";
import { pageHeaderOptions } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StateView } from "@/components/ui/StateView";
import { Text } from "@/components/ui/Text";
import { deliveryMethods } from "@/db/schema";
import { useFocusedQuery } from "@/hooks/useFocusedQuery";
import { useLocalDate } from "@/hooks/useLocalDate";
import { fromIsoDate } from "@/lib/dates";
import { makeStyles } from "@/lib/make-styles";
import {
  fetchStatistics,
  formatDifference,
  type Statistics,
} from "@/lib/statistics";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies } from "@/lib/themes";

const methodColors = {
  SVD: "primary",
  AVD: "secondary",
  "C-Section": "mutedForeground",
} as const;

const chartOptions = [
  { value: "method", label: "Method" },
  { value: "sex", label: "Sex" },
] as const;
const dashboardViews = [
  { value: "overview", label: "Overview" },
  { value: "charts", label: "Charts" },
] as const;
type ChartKind = (typeof chartOptions)[number]["value"];

/** Groups a metric’s label, value, and supporting detail for a single screen-reader announcement. */
function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  const styles = useStyles();
  return (
    <View accessible style={styles.metric}>
      <Text style={styles.title}>{label}</Text>
      <Text header style={styles.value}>
        {value}
      </Text>
      <Text style={styles.detail}>{detail}</Text>
    </View>
  );
}

/** Pairs the graphical proportions with exact counts for assistive technology. */
function Breakdown({
  kind,
  stats,
  selector,
}: {
  kind: ChartKind;
  stats: Statistics;
  selector?: React.ReactElement;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const method = kind === "method";
  const title = method ? "Delivery method" : "Recorded sex";
  const data = method
    ? deliveryMethods.map((deliveryMethod) => ({
        label: deliveryMethod === "C-Section" ? "C-section" : deliveryMethod,
        count: stats.methods[deliveryMethod],
        color: theme[methodColors[deliveryMethod]],
      }))
    : [
        { label: "Female", count: stats.sexes.female, color: theme.primary },
        {
          label: "Male",
          count: stats.sexes.male,
          color: theme.mutedForeground,
        },
      ];
  const known = data.reduce((total, item) => total + item.count, 0);
  const missing = stats.deliveries - known;
  const percent = (count: number) =>
    (count / known).toLocaleString(undefined, {
      style: "percent",
      maximumFractionDigits: 1,
    });
  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <Text style={styles.title}>{title}</Text>
        {selector}
      </View>
      {known ? (
        <View
          accessible
          accessibilityLabel={
            title +
            ". " +
            data
              .map(
                (item) =>
                  item.label + ", " + item.count + ", " + percent(item.count),
              )
              .join(". ")
          }
          style={[styles.chartBody, selector && styles.horizontal]}
        >
          <DonutChart
            width={120}
            height={120}
            data={data}
            valueKey="count"
            labelKey="label"
            colorKey="color"
            legend={false}
            centerLabel={String(known)}
            theme={{ background: theme.card, text: theme.foreground }}
            sliceSeparator={{ width: 2 }}
          />
          <View style={styles.legend}>
            {data.map((item) => (
              <View key={item.label} style={styles.legendRow}>
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text style={styles.legendLabel}>{item.label}</Text>
                <Text style={styles.title}>{percent(item.count)}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <Text style={styles.empty}>
          No {method ? "delivery methods" : "sex values"} recorded
        </Text>
      )}
      <Text style={styles.detail}>{missing} unknown or unrecorded</Text>
    </View>
  );
}

/** Refreshes the whole notebook on focus and keeps the dashboard within the tab viewport. */
export default function StatisticsScreen() {
  // Hooks
  const styles = useStyles();
  const today = useLocalDate();
  const { width, fontScale } = useWindowDimensions();

  // Component state
  const [availableHeight, setAvailableHeight] = useState(0);
  const [view, setView] = useState<"overview" | "charts">("overview");
  const [selected, setSelected] = useState<ChartKind>("method");
  const { data: stats, retry } = useFocusedQuery(
    useCallback(() => fetchStatistics(today), [today]),
  );

  // Derived state
  const compact = width / fontScale < 480;
  const split = availableHeight > 0 && availableHeight / fontScale < 510;

  return (
    <View
      style={styles.screen}
      onLayout={({ nativeEvent }) =>
        setAvailableHeight(nativeEvent.layout.height)
      }
    >
      <Tabs.Screen
        options={pageHeaderOptions("Statistics", "By the numbers", [
          {
            label: "Settings",
            icon: Settings,
            onPress: () => router.push("/settings"),
          },
        ])}
      />
      {stats ? (
        <>
          {split && (
            <SegmentedControl
              accessibilityLabel="Dashboard view"
              options={dashboardViews}
              value={view}
              onChange={setView}
            />
          )}
          {(!split || view === "overview") && (
            <>
              <View accessible style={styles.hero}>
                <View style={styles.heroLabels}>
                  <Text style={styles.heroTitle}>Total clients seen</Text>
                  <Text style={styles.heroDetail}>
                    {stats.added} added this year
                  </Text>
                </View>
                <Text header style={styles.heroValue}>
                  {stats.total.toLocaleString()}
                </Text>
              </View>
              <View style={styles.row}>
                <Metric
                  label="In care now"
                  value={stats.prenatal + stats.postpartum}
                  detail={
                    stats.prenatal +
                    " prenatal · " +
                    stats.postpartum +
                    " postpartum"
                  }
                />
                <Metric
                  label="Due within 30 days"
                  value={stats.due}
                  detail={
                    stats.nextDue
                      ? "Next due " +
                        fromIsoDate(stats.nextDue).toLocaleDateString(
                          undefined,
                          {
                            month: "short",
                            day: "numeric",
                          },
                        )
                      : "No upcoming due dates"
                  }
                />
              </View>
              <View style={styles.row}>
                <Metric
                  label="Average from due date"
                  value={formatDifference(stats.average)}
                  detail={
                    stats.pairedDates
                      ? stats.onDueDate +
                        " of " +
                        stats.pairedDates +
                        " on due date"
                      : "No paired dates"
                  }
                />
                <Metric
                  label="Median birth weight"
                  value={
                    stats.median === null
                      ? "—"
                      : stats.median.toLocaleString() + " g"
                  }
                  detail={
                    stats.weightCount +
                    " recorded " +
                    (stats.weightCount === 1 ? "weight" : "weights")
                  }
                />
              </View>
            </>
          )}
          {(!split || view === "charts") && (
            <View style={styles.row}>
              {compact ? (
                <Breakdown
                  stats={stats}
                  kind={selected}
                  selector={
                    <SegmentedControl
                      accessibilityLabel="Chart"
                      options={chartOptions}
                      value={selected}
                      onChange={setSelected}
                    />
                  }
                />
              ) : (
                <>
                  <Breakdown stats={stats} kind="method" />
                  <Breakdown stats={stats} kind="sex" />
                </>
              )}
            </View>
          )}
        </>
      ) : stats === null ? (
        <StateView
          message="Could not load statistics."
          actionLabel="Retry"
          action={retry}
        />
      ) : (
        <StateView message="Loading statistics…" />
      )}
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background, padding: 14, gap: 10 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  heroLabels: { flex: 1, gap: 3 },
  heroTitle: {
    color: theme.primaryForeground,
    fontFamily: fontFamilies.base.semiBold,
    fontSize: 17,
  },
  heroDetail: { color: theme.primaryForeground, fontSize: 12 },
  heroValue: {
    color: theme.primaryForeground,
    fontSize: 44,
    transform: [{ translateY: -2 }],
  },
  row: { flexDirection: "row", gap: 10, flexGrow: 1 },
  metric: {
    flex: 1,
    justifyContent: "center",
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.card,
    gap: 4,
  },
  title: {
    color: theme.cardForeground,
    fontSize: 14,
    fontFamily: fontFamilies.base.semiBold,
  },
  value: { fontSize: 31, color: theme.primary },
  detail: { fontSize: 12, color: theme.mutedForeground },
  chartCard: {
    flex: 1,
    backgroundColor: theme.card,
    borderRadius: 12,
    padding: 12,
    justifyContent: "space-between",
    gap: 4,
  },
  chartHeader: {
    flexWrap: "wrap",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 4,
  },
  chartBody: { alignItems: "center", justifyContent: "center", gap: 8 },
  horizontal: { flexDirection: "row", gap: 20 },
  legend: { alignSelf: "stretch", justifyContent: "center", gap: 6 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: {
    flexGrow: 1,
    marginEnd: 4,
    fontSize: 13,
    color: theme.foreground,
  },
  empty: { fontSize: 15, color: theme.mutedForeground, paddingVertical: 10 },
}));
