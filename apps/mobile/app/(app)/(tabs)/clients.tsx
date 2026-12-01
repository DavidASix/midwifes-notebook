import { useCallback, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router, Tabs, useFocusEffect } from "expo-router";
import { Search, UserRoundPlus, X } from "lucide-react-native";
import { isNull } from "drizzle-orm";

import { getDb } from "@/db";
import {
  pregnancies,
  pregnanciesSchema,
  clients,
  clientsSchema,
} from "@/db/schema";
import {
  clientStatusFilters,
  getClientStatusFilterForOffset,
  groupClientsByLastName,
  isClientVisible,
  type ClientListSection,
  type ClientStatusFilter,
} from "@/lib/client-list";
import { makeStyles } from "@/lib/make-styles";
import { pageHeaderOptions } from "@/components/ui/PageHeader";
import { fontFamilies, fontSize } from "@/lib/themes";

import { ClientListView } from "@/components/ClientListView";
import { ClientStatusFilters } from "@/components/ClientStatusFilters";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

import {
  withPregnancySummary,
  type ClientWithPregnancySummary as ClientRecord,
} from "@/lib/client-pregnancies";

const clientListSchema = clientsSchema.array();

type ClientView = {
  filter: ClientStatusFilter;
  sections: ClientListSection<ClientRecord>[];
};

export default function ClientsScreen() {
  const db = getDb();
  const { width: pageWidth } = useWindowDimensions();
  const styles = useStyles();
  const pagerRef = useRef<FlatList<ClientView>>(null);
  const [data, setData] = useState<ClientRecord[]>();
  const [pregnancyNamesByClient, setPregnancyNamesByClient] = useState<
    Map<number, string[]>
  >(new Map());
  const [hasLoadError, setHasLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ClientStatusFilter>("all");

  const fetchClients = useCallback(async () => {
    try {
      const [clientRows, pregnancyRows] = await Promise.all([
        db.select().from(clients).where(isNull(clients.deletedAt)),
        db.select().from(pregnancies).where(isNull(pregnancies.deletedAt)),
      ]);
      const clientResult = clientListSchema.safeParse(clientRows);
      const pregnancyResult = pregnanciesSchema
        .array()
        .safeParse(pregnancyRows);
      if (!clientResult.success || !pregnancyResult.success) {
        setHasLoadError(true);
        return;
      }

      const groupedNames = new Map<number, string[]>();
      for (const pregnancy of pregnancyResult.data) {
        const name = pregnancy.name?.trim();
        if (!name) continue;
        groupedNames.set(pregnancy.clientId, [
          ...(groupedNames.get(pregnancy.clientId) ?? []),
          name,
        ]);
      }
      setData(
        clientResult.data.map((client) =>
          withPregnancySummary(client, pregnancyResult.data),
        ),
      );
      setPregnancyNamesByClient(groupedNames);
      setHasLoadError(false);
    } catch {
      setHasLoadError(true);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void fetchClients();
    }, [fetchClients]),
  );

  const clientViews = useMemo<ClientView[]>(
    () =>
      clientStatusFilters.map((filter) => ({
        filter,
        sections: groupClientsByLastName(
          (data ?? []).filter((client) =>
            isClientVisible(
              client,
              query,
              filter,
              pregnancyNamesByClient.get(client.id),
            ),
          ),
        ),
      })),
    [pregnancyNamesByClient, data, query],
  );

  const headerLabel =
    data && !hasLoadError
      ? `${data.length} ${data.length === 1 ? "Client" : "Clients"}, ${data.filter((client) => client.isActive).length} in care`
      : undefined;

  function selectStatusFilter(filter: ClientStatusFilter) {
    setStatusFilter(filter);
    pagerRef.current?.scrollToIndex({
      index: clientStatusFilters.indexOf(filter),
      animated: true,
    });
  }

  function closeSearch() {
    setQuery("");
    setIsSearchOpen(false);
  }

  return (
    <View style={styles.container}>
      <Tabs.Screen
        options={pageHeaderOptions("Clients", headerLabel, [
          {
            label: "Search clients",
            icon: Search,
            onPress: () => setIsSearchOpen(true),
          },
          {
            label: "Add client",
            icon: UserRoundPlus,
            onPress: () => router.push("/clients/new"),
          },
        ])}
      />
      {isSearchOpen && (
        <View style={styles.searchContainer}>
          <Search color={styles.searchIcon.color} size={19} />
          <TextInput
            accessibilityLabel="Search client, partner, or baby names"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            onChangeText={setQuery}
            placeholder="Search names"
            placeholderTextColor={styles.searchPlaceholder.color}
            returnKeyType="search"
            style={styles.searchInput}
            value={query}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close search"
            hitSlop={8}
            onPress={closeSearch}
          >
            <X color={styles.searchIcon.color} size={20} />
          </Pressable>
        </View>
      )}
      <ClientStatusFilters
        selected={statusFilter}
        onChange={selectStatusFilter}
      />
      {hasLoadError ? (
        <View style={styles.errorState}>
          <Text header style={styles.errorTitle}>
            Couldn’t load clients
          </Text>
          <Text style={styles.errorText}>
            Check the database and try again.
          </Text>
          <Button onPress={() => void fetchClients()} title="Retry" />
        </View>
      ) : (
        <FlatList
          ref={pagerRef}
          horizontal
          pagingEnabled
          bounces={false}
          data={clientViews}
          decelerationRate="fast"
          getItemLayout={(_, index) => ({
            length: pageWidth,
            offset: pageWidth * index,
            index,
          })}
          initialNumToRender={clientStatusFilters.length}
          keyExtractor={(view) => view.filter}
          keyboardDismissMode="on-drag"
          maxToRenderPerBatch={clientStatusFilters.length}
          onMomentumScrollEnd={({ nativeEvent }) => {
            setStatusFilter(
              getClientStatusFilterForOffset(
                nativeEvent.contentOffset.x,
                pageWidth,
              ),
            );
          }}
          removeClippedSubviews={false}
          renderItem={({ item }) => (
            <ClientListView
              sections={item.sections}
              emptyMessage={
                query.trim() || item.filter !== "all"
                  ? "No matching clients."
                  : "No clients yet."
              }
              width={pageWidth}
            />
          )}
          showsHorizontalScrollIndicator={false}
          windowSize={clientStatusFilters.length + 1}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  errorState: {
    flex: 1,
    padding: 28,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  errorTitle: {
    color: theme.primary,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize["2xl"],
    textAlign: "center",
  },
  errorText: {
    color: theme.mutedForeground,
    fontSize: fontSize.md,
    lineHeight: 22,
    textAlign: "center",
  },
  searchContainer: {
    marginHorizontal: 16,
    marginVertical: 10,
    minHeight: 44,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: theme.input,
    borderRadius: 12,
    backgroundColor: theme.card,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    color: theme.foreground,
    fontFamily: fontFamilies.base.regular,
    fontSize: fontSize.md,
  },
  searchIcon: {
    color: theme.mutedForeground,
  },
  searchPlaceholder: {
    color: theme.mutedForeground,
  },
}));
