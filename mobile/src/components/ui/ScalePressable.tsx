import { type ReactNode, useRef } from "react";
import { Animated, Pressable, type StyleProp, type ViewStyle } from "react-native";

interface IScalePressableProps {
    children: ReactNode;
    onPress?: () => void;
    disabled?: boolean;
    activeScale?: number;
    style?: StyleProp<ViewStyle>;
    contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Tactile spring-animated pressable wrapper for cards and action tiles.
 */
export const ScalePressable = ({ children, onPress, disabled = false, activeScale = 0.97, style, contentStyle }: IScalePressableProps) => {
    const scale = useRef(new Animated.Value(1)).current;

    const animateTo = (toValue: number) => {
        Animated.spring(scale, {
            toValue,
            speed: 35,
            bounciness: 6,
            useNativeDriver: true,
        }).start();
    };

    return (
        <Animated.View style={[{ transform: [{ scale }] }, style]}>
            <Pressable
                onPress={onPress}
                disabled={disabled}
                style={contentStyle}
                onPressIn={() => {
                    if (!disabled) {
                        animateTo(activeScale);
                    }
                }}
                onPressOut={() => {
                    animateTo(1);
                }}
            >
                {children}
            </Pressable>
        </Animated.View>
    );
};
