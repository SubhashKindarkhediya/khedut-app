import { Tabs } from "expo-router";
import { BarChart3, CircleUserRound, Home, Sprout } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, RADIUS } from "@/constants";

function TabIconPill({ focused, children }: { focused: boolean; children: ReactNode }) {
    return <View style={[styles.iconPill, focused && styles.iconPillActive]}>{children}</View>;
}

export default function TabsLayout() {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const bottomPad = Math.max(insets.bottom, 8);

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                animation: "shift",
                tabBarHideOnKeyboard: true,
                tabBarActiveTintColor: COLORS.primary,
                tabBarInactiveTintColor: COLORS.textSecondary,
                tabBarStyle: {
                    backgroundColor: COLORS.surface,
                    borderTopWidth: 1,
                    borderTopColor: COLORS.border,
                    height: 58 + bottomPad,
                    paddingTop: 6,
                    paddingBottom: bottomPad,
                    elevation: 10,
                    shadowColor: "#1F2937",
                    shadowOffset: { width: 0, height: -2 },
                    shadowOpacity: 0.06,
                    shadowRadius: 8,
                },
                tabBarItemStyle: {
                    paddingVertical: 2,
                },
                tabBarLabelStyle: {
                    fontSize: 11.5,
                    fontWeight: "700",
                    marginTop: 2,
                },
            }}
        >
            <Tabs.Screen
                name="home"
                options={{
                    title: t("tabs.home"),
                    tabBarIcon: ({ color, focused }) => (
                        <TabIconPill focused={focused}>
                            <Home size={20} color={color} strokeWidth={focused ? 2.35 : 1.85} />
                        </TabIconPill>
                    ),
                }}
            />
            <Tabs.Screen
                name="farming"
                options={{
                    title: t("tabs.farming"),
                    tabBarIcon: ({ color, focused }) => (
                        <TabIconPill focused={focused}>
                            <Sprout size={20} color={color} strokeWidth={focused ? 2.35 : 1.85} />
                        </TabIconPill>
                    ),
                }}
            />
            <Tabs.Screen
                name="reports"
                options={{
                    title: t("tabs.reports"),
                    tabBarIcon: ({ color, focused }) => (
                        <TabIconPill focused={focused}>
                            <BarChart3 size={20} color={color} strokeWidth={focused ? 2.35 : 1.85} />
                        </TabIconPill>
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: t("tabs.profile"),
                    tabBarIcon: ({ color, focused }) => (
                        <TabIconPill focused={focused}>
                            <CircleUserRound size={20} color={color} strokeWidth={focused ? 2.35 : 1.85} />
                        </TabIconPill>
                    ),
                }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    iconPill: {
        width: 50,
        height: 30,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    iconPillActive: {
        backgroundColor: COLORS.primaryTint,
    },
});
