import "@/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppToastBanner } from "@/components/ui";
import { queryClient } from "@/configs/queryClient";
import { COLORS } from "@/constants";
import { useAuthStore } from "@/store";

export default function RootLayout() {
    const bootstrapSession = useAuthStore((state) => state.bootstrapSession);

    useEffect(() => {
        void bootstrapSession();
    }, [bootstrapSession]);

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaProvider>
                <QueryClientProvider client={queryClient}>
                    <StatusBar style="dark" />
                    <Stack
                        screenOptions={{
                            headerShown: false,
                            animation: "slide_from_right",
                            contentStyle: { backgroundColor: COLORS.background },
                        }}
                    />
                    <AppToastBanner />
                </QueryClientProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}
