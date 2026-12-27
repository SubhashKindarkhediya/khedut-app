import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

interface IKhetiHisabIconProps {
    size?: number;
}

export const KhetiHisabIcon = ({ size = 44 }: IKhetiHisabIconProps) => {
    return (
        <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
                <LinearGradient id="wheatGold" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#F59E0B" />
                    <Stop offset="100%" stopColor="#D97706" />
                </LinearGradient>
                <LinearGradient id="leafGreen" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#2E7D32" />
                    <Stop offset="100%" stopColor="#1B5E20" />
                </LinearGradient>
            </Defs>

            {/* Spiral Ledger Book Body */}
            <Rect x="13" y="8" width="32" height="44" rx="6" fill="#1B5E20" />
            <Rect x="20.5" y="12" width="21" height="36" rx="3.5" fill="#FAF7F2" />

            {/* Spiral Rings */}
            <Rect x="8.5" y="15.5" width="9.5" height="5" rx="2.5" fill="#FAF7F2" />
            <Rect x="9.5" y="16.4" width="7.5" height="3.2" rx="1.6" fill="#1B5E20" />

            <Rect x="8.5" y="26.5" width="9.5" height="5" rx="2.5" fill="#FAF7F2" />
            <Rect x="9.5" y="27.4" width="7.5" height="3.2" rx="1.6" fill="#1B5E20" />

            <Rect x="8.5" y="37.5" width="9.5" height="5" rx="2.5" fill="#FAF7F2" />
            <Rect x="9.5" y="38.4" width="7.5" height="3.2" rx="1.6" fill="#1B5E20" />

            {/* Growth Bar Chart Inside Page */}
            <Rect x="23.5" y="26.5" width="3.8" height="5.5" rx="1.2" fill="#1B5E20" />
            <Rect x="29" y="23.5" width="3.8" height="8.5" rx="1.2" fill="#1B5E20" />
            <Rect x="34.5" y="20" width="3.8" height="12" rx="1.2" fill="#1B5E20" />

            <Path d="M 23.2 22.5 Q 30.5 21.5 37.5 15.5" stroke="#1B5E20" strokeWidth="2.1" strokeLinecap="round" fill="none" />
            <Path d="M 34.2 15.3 L 38.2 15.0 L 37.7 19.0" stroke="#1B5E20" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />

            {/* Ledger Rows */}
            <Circle cx="24.5" cy="37" r="1.3" fill="#1B5E20" />
            <Rect x="27.5" y="36" width="10.5" height="2" rx="1" fill="#1B5E20" />

            <Circle cx="24.5" cy="42" r="1.3" fill="#1B5E20" />
            <Rect x="27.5" y="41" width="9" height="2" rx="1" fill="#1B5E20" />

            {/* Golden Wheat Stalk */}
            <G transform="translate(48.5, 28) rotate(22)">
                <Path d="M 0 -13 L 0 18" stroke="#FAF7F2" strokeWidth="4.2" strokeLinecap="round" />
                <Ellipse cx="0" cy="-12" rx="3.4" ry="5.3" fill="#FAF7F2" />
                <Ellipse cx="-3.3" cy="-6" rx="3.2" ry="4.9" transform="rotate(-32 -3.3 -6)" fill="#FAF7F2" />
                <Ellipse cx="3.3" cy="-6" rx="3.2" ry="4.9" transform="rotate(32 3.3 -6)" fill="#FAF7F2" />
                <Ellipse cx="-3.5" cy="-0.5" rx="3.2" ry="4.9" transform="rotate(-32 -3.5 -0.5)" fill="#FAF7F2" />
                <Ellipse cx="3.5" cy="-0.5" rx="3.2" ry="4.9" transform="rotate(32 3.5 -0.5)" fill="#FAF7F2" />
                <Ellipse cx="-3.3" cy="5" rx="3.2" ry="4.9" transform="rotate(-32 -3.3 5)" fill="#FAF7F2" />
                <Ellipse cx="3.3" cy="5" rx="3.2" ry="4.9" transform="rotate(32 3.3 5)" fill="#FAF7F2" />

                <Path d="M 0 -13 L 0 18" stroke="#D97706" strokeWidth="1.9" strokeLinecap="round" />
                <Ellipse cx="0" cy="-12" rx="2.3" ry="4.2" fill="url(#wheatGold)" />
                <Ellipse cx="-3.3" cy="-6" rx="2.1" ry="3.8" transform="rotate(-32 -3.3 -6)" fill="url(#wheatGold)" />
                <Ellipse cx="3.3" cy="-6" rx="2.1" ry="3.8" transform="rotate(32 3.3 -6)" fill="url(#wheatGold)" />
                <Ellipse cx="-3.5" cy="-0.5" rx="2.1" ry="3.8" transform="rotate(-32 -3.5 -0.5)" fill="url(#wheatGold)" />
                <Ellipse cx="3.5" cy="-0.5" rx="2.1" ry="3.8" transform="rotate(32 3.5 -0.5)" fill="url(#wheatGold)" />
                <Ellipse cx="-3.3" cy="5" rx="2.1" ry="3.8" transform="rotate(-32 -3.3 5)" fill="url(#wheatGold)" />
                <Ellipse cx="3.3" cy="5" rx="2.1" ry="3.8" transform="rotate(32 3.3 5)" fill="url(#wheatGold)" />
            </G>

            {/* Sweeping Green Leaf */}
            <Path d="M 32.5 53.5 C 32.5 43, 43 36.5, 56.5 37.5 C 55.5 49, 45 55.5, 32.5 53.5 Z" fill="#FAF7F2" stroke="#FAF7F2" strokeWidth="2.8" strokeLinejoin="round" />
            <Path d="M 33.5 52.8 C 33.5 43.5, 43.2 37.5, 55.5 38.4 C 54.6 48.5, 44.8 54.6, 33.5 52.8 Z" fill="url(#leafGreen)" />
            <Path d="M 35 51.6 C 41.2 47.8, 47 44, 52.8 40.6" stroke="#FAF7F2" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </Svg>
    );
};
