import { type ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, type ViewStyle } from "react-native";

interface IFadeInSlideProps {
    children: ReactNode;
    delay?: number;
    duration?: number;
    offsetY?: number;
    style?: ViewStyle;
}

/**
 * Smooth UI-thread entrance transition (fade + gentle upward slide).
 */
export const FadeInSlide = ({ children, delay = 0, duration = 360, offsetY = 14, style }: IFadeInSlideProps) => {
    const opacity = useRef(new Animated.Value(0)).current;
    const translateY = useRef(new Animated.Value(offsetY)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(opacity, {
                toValue: 1,
                duration,
                delay,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(translateY, {
                toValue: 0,
                duration,
                delay,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
        ]).start();
    }, [delay, duration, opacity, translateY]);

    return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
};
