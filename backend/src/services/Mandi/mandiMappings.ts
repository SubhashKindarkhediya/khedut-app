import { CROP_TYPE, MANDI_PRICE_UNIT, MANDI_SORT_BY, MANDI_SORT_ORDER } from "../../constants/app";
import type { TMandiUnitLabel, TRawAgmarknetRecord } from "../../types";

export const UNIT_METADATA: Record<MANDI_PRICE_UNIT, TMandiUnitLabel> = {
    [MANDI_PRICE_UNIT.MAN]: {
        unit: MANDI_PRICE_UNIT.MAN,
        label: "20 kg",
        labelGujarati: "મણ (20 kg)",
        kgFactor: 5,
    },
    [MANDI_PRICE_UNIT.QUINTAL]: {
        unit: MANDI_PRICE_UNIT.QUINTAL,
        label: "100 kg (Quintal)",
        labelGujarati: "ક્વિન્ટલ (100 kg)",
        kgFactor: 1,
    },
};

export const CATEGORY_GUJARATI_MAP: Record<string, string> = {
    OILSEEDS: "તેલીબિયાં",
    FIBRE: "રોકડિયા પાક",
    SPICES: "મસાલા",
    CEREALS: "અનાજ",
    PULSES: "કઠોળ",
    VEGETABLES: "શાકભાજી",
    FRUITS: "ફળ",
    OTHER: "અન્ય",
};

export interface ISeedCommoditySpec {
    name: string;
    nameGujarati: string;
    category: string;
    categoryGujarati: string;
    cropCode: CROP_TYPE | null;
    aliases: string[];
}

export const INITIAL_COMMODITY_SPECS: ISeedCommoditySpec[] = [
    // Oilseeds
    {
        name: "Groundnut",
        nameGujarati: "મગફળી",
        category: "OILSEEDS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.OILSEEDS,
        cropCode: CROP_TYPE.GROUNDNUT,
        aliases: ["GROUNDNUT", "GROUND NUT", "GROUND NUT SEED", "GROUNDNUT (SPLIT)", "GROUNDNUT(SPLIT)", "GROUNDNUT PODS (RAW)"],
    },
    {
        name: "Castor Seed",
        nameGujarati: "એરંડા",
        category: "OILSEEDS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.OILSEEDS,
        cropCode: CROP_TYPE.CASTOR,
        aliases: ["CASTOR SEED", "CASTOR"],
    },
    {
        name: "Sesamum",
        nameGujarati: "તલ",
        category: "OILSEEDS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.OILSEEDS,
        cropCode: CROP_TYPE.SESAME,
        aliases: ["SESAMUM(SESAME,GINGELLY,TIL)", "SESAME", "TIL", "SESAMUM"],
    },
    {
        name: "Soyabean",
        nameGujarati: "સોયાબીન",
        category: "OILSEEDS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.OILSEEDS,
        cropCode: CROP_TYPE.SOYBEAN,
        aliases: ["SOYABEAN", "SOYBEAN"],
    },
    {
        name: "Mustard",
        nameGujarati: "રાયડો",
        category: "OILSEEDS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.OILSEEDS,
        cropCode: null,
        aliases: ["MUSTARD", "MUSTARD SEED", "RAYEE"],
    },

    // Cash / Fibre
    {
        name: "Cotton",
        nameGujarati: "કપાસ",
        category: "FIBRE",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FIBRE,
        cropCode: CROP_TYPE.COTTON,
        aliases: ["COTTON", "COTTON (KAPAS)", "COTTON SEED", "KAPAS"],
    },
    {
        name: "Sanai / Sunhemp",
        nameGujarati: "શણ",
        category: "FIBRE",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FIBRE,
        cropCode: null,
        aliases: ["SANAI/SUNHEMP", "SUNHEMP"],
    },

    // Spices
    {
        name: "Cumin Seed",
        nameGujarati: "જીરું",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: CROP_TYPE.CUMIN,
        aliases: ["CUMIN SEED", "CUMMIN SEED(JEERA)", "CUMIN SEED(JEERA)", "CUMIN", "JEERA"],
    },
    {
        name: "Fennel (Variyali)",
        nameGujarati: "વરિયાળી",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["SOANF", "SAUNF", "FENNEL", "FENNEL SEED"],
    },
    {
        name: "Isabgul",
        nameGujarati: "ઈસબગુલ",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["ISABGUL(PSYLLIUM)", "ISABGUL (PSYLLIUM)", "ISABGUL"],
    },
    {
        name: "Ajwan",
        nameGujarati: "અજમો",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["AJWAN", "AJWAIN"],
    },
    {
        name: "Suva (Dill Seed)",
        nameGujarati: "સુવા",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["SUVA(DILL SEED)", "DILL SEED", "SUVA"],
    },
    {
        name: "Methi Seeds",
        nameGujarati: "મેથી",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["METHI SEEDS", "FENUGREEK"],
    },
    {
        name: "Coriander",
        nameGujarati: "ધાણા",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["CORRIANDER SEED", "CORIANDER SEED", "CORIANDER(LEAVES)"],
    },
    {
        name: "Garlic",
        nameGujarati: "લસણ",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["GARLIC"],
    },
    {
        name: "Dry Chillies",
        nameGujarati: "સૂકા મરચાં",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["DRY CHILLIES", "CHILI RED", "RED CHILLI"],
    },
    {
        name: "Ginger (Green)",
        nameGujarati: "આદુ",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["GINGER(GREEN)", "GINGER"],
    },
    {
        name: "Turmeric (Raw)",
        nameGujarati: "લીલી હળદર",
        category: "SPICES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.SPICES,
        cropCode: null,
        aliases: ["TURMERIC(RAW)", "TURMERIC"],
    },

    // Cereals
    {
        name: "Wheat",
        nameGujarati: "ઘઉં",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: CROP_TYPE.WHEAT,
        aliases: ["WHEAT", "WHEAT(HUSKED)", "LOKWAN WHEAT"],
    },
    {
        name: "Bajra",
        nameGujarati: "બાજરી",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: CROP_TYPE.BAJRA,
        aliases: ["BAJRA(PEARL MILLET/CUMBU)", "BAJRA"],
    },
    {
        name: "Jowar (Sorghum)",
        nameGujarati: "જુવાર",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: null,
        aliases: ["JOWAR(SORGHUM)", "JOWAR"],
    },
    {
        name: "Maize",
        nameGujarati: "મકાઈ",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: null,
        aliases: ["MAIZE"],
    },
    {
        name: "Paddy",
        nameGujarati: "ડાંગર",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: null,
        aliases: ["PADDY(COMMON)", "PADDY(FINE/SUPERFINE/GRADE A)", "PADDY(DHAN)(COMMON)"],
    },
    {
        name: "Rice",
        nameGujarati: "ચોખા",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: null,
        aliases: ["RICE"],
    },
    {
        name: "Rajgir",
        nameGujarati: "રાજગરો",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: null,
        aliases: ["RAJGIR"],
    },
    {
        name: "Foxtail Millet",
        nameGujarati: "કાંગ",
        category: "CEREALS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.CEREALS,
        cropCode: null,
        aliases: ["FOXTAIL MILLET(NAVANE)"],
    },

    // Pulses
    {
        name: "Gram",
        nameGujarati: "ચણા",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: CROP_TYPE.GRAM,
        aliases: ["GRAM", "BENGAL GRAM(GRAM)(WHOLE)", "BENGAL GRAM (GRAM)(WHOLE)", "GRAM RAW(CHHOLIA)", "KABULI CHANA(CHICKPEAS-WHITE)", "BIG GRAM"],
    },
    {
        name: "Tuver (Arhar)",
        nameGujarati: "તુવેર",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: CROP_TYPE.TUVER,
        aliases: ["ARHAR (TUR/RED GRAM)(WHOLE)", "ARHAR(TUR/RED GRAM)(WHOLE)", "RED GRAM/ARHAR/TUR(WHOLE)", "PEGEON PEA(ARHAR FALI)", "TUR", "TUVER"],
    },
    {
        name: "Green Gram (Moong)",
        nameGujarati: "મગ",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: null,
        aliases: ["GREEN GRAM(MOONG)(WHOLE)", "GREEN GRAM (MOONG)(WHOLE)", "MOONG"],
    },
    {
        name: "Black Gram (Urad)",
        nameGujarati: "અડદ",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: null,
        aliases: ["BLACK GRAM(URD BEANS)(WHOLE)", "BLACK GRAM (URD BEANS)(WHOLE)", "URAD BEANS"],
    },
    {
        name: "Guar Seed",
        nameGujarati: "ગુવાર",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: null,
        aliases: ["GUAR SEED(CLUSTER BEANS SEED)", "GUAR SEED", "GUAR", "CLUSTER BEANS"],
    },
    {
        name: "Moath Dal",
        nameGujarati: "મઠ",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: null,
        aliases: ["MOATH DAL", "MOTH"],
    },
    {
        name: "Cowpea",
        nameGujarati: "ચોળી",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: null,
        aliases: ["COWPEA(LOBIA/KARAMANI)", "COWPEA(VEG)"],
    },
    {
        name: "Kulthi (Horse Gram)",
        nameGujarati: "કળથી",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: null,
        aliases: ["KULTHI(HORSE GRAM)"],
    },
    {
        name: "Field Pea",
        nameGujarati: "વટાણા (સૂકા)",
        category: "PULSES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.PULSES,
        cropCode: null,
        aliases: ["FIELD PEA"],
    },

    // Vegetables
    {
        name: "Onion",
        nameGujarati: "ડુંગળી",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: CROP_TYPE.ONION,
        aliases: ["ONION", "ONION GREEN"],
    },
    {
        name: "Potato",
        nameGujarati: "બટાકા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["POTATO"],
    },
    {
        name: "Tomato",
        nameGujarati: "ટમેટા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["TOMATO"],
    },
    {
        name: "Green Chilli",
        nameGujarati: "લીલા મરચાં",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["GREEN CHILLI"],
    },
    {
        name: "Lemon",
        nameGujarati: "લીંબુ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["LEMON"],
    },
    {
        name: "Brinjal",
        nameGujarati: "રીંગણ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["BRINJAL"],
    },
    {
        name: "Cabbage",
        nameGujarati: "કોબીજ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["CABBAGE"],
    },
    {
        name: "Cauliflower",
        nameGujarati: "ફ્લાવર",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["CAULIFLOWER"],
    },
    {
        name: "Bhindi (Okra)",
        nameGujarati: "ભીંડા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["BHINDI(LADIES FINGER)", "BHINDI"],
    },
    {
        name: "Bottle Gourd",
        nameGujarati: "દૂધી",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["BOTTLE GOURD"],
    },
    {
        name: "Bitter Gourd",
        nameGujarati: "કારેલા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["BITTER GOURD"],
    },
    {
        name: "Ridgeguard (Tori)",
        nameGujarati: "તુરિયા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["RIDGEGUARD(TORI)"],
    },
    {
        name: "Sponge Gourd",
        nameGujarati: "ગલકા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["SPONGE GOURD"],
    },
    {
        name: "Snakeguard",
        nameGujarati: "પંડોળા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["SNAKEGUARD"],
    },
    {
        name: "Pointed Gourd",
        nameGujarati: "પરવળ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["POINTED GOURD(PARVAL)"],
    },
    {
        name: "Little Gourd (Tindora)",
        nameGujarati: "ટીંડોળા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["LITTLE GOURD(KUNDRU)"],
    },
    {
        name: "Tinda",
        nameGujarati: "ટીંડા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["TINDA"],
    },
    {
        name: "Cucumber",
        nameGujarati: "કાકડી",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["CUCUMBAR(KHEERA)", "LONG MELON(KAKRI)"],
    },
    {
        name: "Carrot",
        nameGujarati: "ગાજર",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["CARROT"],
    },
    {
        name: "Raddish",
        nameGujarati: "મૂળા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["RADDISH", "RAT TAIL RADISH(MOGARI)"],
    },
    {
        name: "Beetroot",
        nameGujarati: "બીટ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["BEETROOT"],
    },
    {
        name: "Drumstick",
        nameGujarati: "સરગવો",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["DRUMSTICK"],
    },
    {
        name: "Pumpkin",
        nameGujarati: "કોળું",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["PUMPKIN"],
    },
    {
        name: "Spinach",
        nameGujarati: "પાલક",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["SPINACH"],
    },
    {
        name: "Methi (Leaves)",
        nameGujarati: "લીલી મેથી",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["METHI(LEAVES)"],
    },
    {
        name: "Mint (Pudina)",
        nameGujarati: "ફુદીનો",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["MINT(PUDINA)"],
    },
    {
        name: "Capsicum",
        nameGujarati: "શિમલા મરચું",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["CAPSICUM"],
    },
    {
        name: "Green Peas",
        nameGujarati: "વટાણા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["PEAS WET", "PEA POD/PEA COD/हरी मटर"],
    },
    {
        name: "Sweet Potato",
        nameGujarati: "શક્કરીયા",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["SWEET POTATO"],
    },
    {
        name: "Yam (Ratalu)",
        nameGujarati: "રતાળુ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["YAM(RATALU)"],
    },
    {
        name: "Suran (Elephant Yam)",
        nameGujarati: "સૂરણ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["ELEPHANT YAM(SURAN)/AMORPHOPHALLUS"],
    },
    {
        name: "Papadi (Surat Beans)",
        nameGujarati: "પાપડી",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["SURAT BEANS(PAPADI)"],
    },
    {
        name: "Valor / Seam Beans",
        nameGujarati: "વાલ",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["INDIAN BEANS(SEAM)"],
    },
    {
        name: "Beans / Fansi",
        nameGujarati: "ફણસી",
        category: "VEGETABLES",
        categoryGujarati: CATEGORY_GUJARATI_MAP.VEGETABLES,
        cropCode: null,
        aliases: ["BEANS", "FRENCH BEANS(FRASBEAN)"],
    },

    // Fruits
    {
        name: "Mango",
        nameGujarati: "કેરી",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: CROP_TYPE.MANGO,
        aliases: ["MANGO", "MANGO (RAW-RIPE)"],
    },
    {
        name: "Banana",
        nameGujarati: "કેળા",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["BANANA", "BANANA - GREEN"],
    },
    {
        name: "Papaya",
        nameGujarati: "પપૈયા",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["PAPAYA", "PAPAYA(RAW)"],
    },
    {
        name: "Guava",
        nameGujarati: "જામફળ",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["GUAVA"],
    },
    {
        name: "Chikoo (Sapota)",
        nameGujarati: "ચીકુ",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["CHIKOOS(SAPOTA)"],
    },
    {
        name: "Pomegranate",
        nameGujarati: "દાડમ",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["POMEGRANATE"],
    },
    {
        name: "Orange",
        nameGujarati: "સંતરા",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["ORANGE"],
    },
    {
        name: "Mousambi (Sweet Lime)",
        nameGujarati: "મોસંબી",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["MOUSAMBI(SWEET LIME)"],
    },
    {
        name: "Water Melon",
        nameGujarati: "તરબૂચ",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["WATER MELON"],
    },
    {
        name: "Muskmelon",
        nameGujarati: "શક્કરટેટી",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["KARBUJA(MUSK MELON)"],
    },
    {
        name: "Apple",
        nameGujarati: "સફરજન",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["APPLE"],
    },
    {
        name: "Grapes",
        nameGujarati: "દ્રાક્ષ",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["GRAPES"],
    },
    {
        name: "Pineapple",
        nameGujarati: "અનાનસ",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["PINEAPPLE"],
    },
    {
        name: "Seetapal",
        nameGujarati: "સીતાફળ",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["SEETAPAL"],
    },
    {
        name: "Ber",
        nameGujarati: "બોર",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["BER(ZIZYPHUS/BOREHANNU)"],
    },
    {
        name: "Tender Coconut",
        nameGujarati: "નાળિયેર પાણી",
        category: "FRUITS",
        categoryGujarati: CATEGORY_GUJARATI_MAP.FRUITS,
        cropCode: null,
        aliases: ["TENDER COCONUT"],
    },
];

const DISTRICT_CANONICAL_MAP: Record<string, { canonical: string; gujarati: string }> = {
    AHMEDABAD: { canonical: "Ahmedabad", gujarati: "અમદાવાદ" },
    AMRELI: { canonical: "Amreli", gujarati: "અમરેલી" },
    ANAND: { canonical: "Anand", gujarati: "આણંદ" },
    ARAVALLI: { canonical: "Aravalli", gujarati: "અરવલ્લી" },
    ARVALLI: { canonical: "Aravalli", gujarati: "અરવલ્લી" },
    BANASKANTH: { canonical: "Banaskantha", gujarati: "બનાસકાંઠા" },
    BANASKANTHA: { canonical: "Banaskantha", gujarati: "બનાસકાંઠા" },
    BHARUCH: { canonical: "Bharuch", gujarati: "ભરૂચ" },
    BHAVNAGAR: { canonical: "Bhavnagar", gujarati: "ભાવનગર" },
    BOTAD: { canonical: "Botad", gujarati: "બોટાદ" },
    "CHHOTA UDAIPUR": { canonical: "Chhota Udepur", gujarati: "છોટા ઉદેપુર" },
    "CHHOTA UDEPUR": { canonical: "Chhota Udepur", gujarati: "છોટા ઉદેપુર" },
    DAHOD: { canonical: "Dahod", gujarati: "દાહોદ" },
    DANG: { canonical: "Dang", gujarati: "ડાંગ" },
    "THE DANGS": { canonical: "Dang", gujarati: "ડાંગ" },
    "DEVBHOOMI DWARKA": { canonical: "Devbhoomi Dwarka", gujarati: "દેવભૂમિ દ્વારકા" },
    GANDHINAGAR: { canonical: "Gandhinagar", gujarati: "ગાંધીનગર" },
    "GIR SOMNATH": { canonical: "Gir Somnath", gujarati: "ગીર સોમનાથ" },
    JAMNAGAR: { canonical: "Jamnagar", gujarati: "જામનગર" },
    JUNAGADH: { canonical: "Junagadh", gujarati: "જૂનાગઢ" },
    JUNAGARH: { canonical: "Junagadh", gujarati: "જૂનાગઢ" },
    KACHCHH: { canonical: "Kachchh", gujarati: "કચ્છ" },
    KUTCH: { canonical: "Kachchh", gujarati: "કચ્છ" },
    KHEDA: { canonical: "Kheda", gujarati: "ખેડા" },
    MAHISAGAR: { canonical: "Mahisagar", gujarati: "મહીસાગર" },
    MEHSANA: { canonical: "Mehsana", gujarati: "મહેસાણા" },
    MAHESANA: { canonical: "Mehsana", gujarati: "મહેસાણા" },
    MORBI: { canonical: "Morbi", gujarati: "મોરબી" },
    NARMADA: { canonical: "Narmada", gujarati: "નર્મદા" },
    NAVSARI: { canonical: "Navsari", gujarati: "નવસારી" },
    PANCHMAHALS: { canonical: "Panchmahal", gujarati: "પંચમહાલ" },
    PANCHMAHAL: { canonical: "Panchmahal", gujarati: "પંચમહાલ" },
    "PANCH MAHALS": { canonical: "Panchmahal", gujarati: "પંચમહાલ" },
    PATAN: { canonical: "Patan", gujarati: "પાટણ" },
    PORBANDAR: { canonical: "Porbandar", gujarati: "પોરબંદર" },
    RAJKOT: { canonical: "Rajkot", gujarati: "રાજકોટ" },
    SABARKANTHA: { canonical: "Sabarkantha", gujarati: "સાબરકાંઠા" },
    SABARKANTH: { canonical: "Sabarkantha", gujarati: "સાબરકાંઠા" },
    SURAT: { canonical: "Surat", gujarati: "સુરત" },
    SURENDRANAGAR: { canonical: "Surendranagar", gujarati: "સુરેન્દ્રનગર" },
    TAPI: { canonical: "Tapi", gujarati: "તાપી" },
    VADODARA: { canonical: "Vadodara", gujarati: "વડોદરા" },
    "VADODARA(BARODA)": { canonical: "Vadodara", gujarati: "વડોદરા" },
    VALSAD: { canonical: "Valsad", gujarati: "વલસાડ" },
    અમદાવાદ: { canonical: "Ahmedabad", gujarati: "અમદાવાદ" },
    અમરેલી: { canonical: "Amreli", gujarati: "અમરેલી" },
    આણંદ: { canonical: "Anand", gujarati: "આણંદ" },
    અરવલ્લી: { canonical: "Aravalli", gujarati: "અરવલ્લી" },
    બનાસકાંઠા: { canonical: "Banaskantha", gujarati: "બનાસકાંઠા" },
    ભરૂચ: { canonical: "Bharuch", gujarati: "ભરૂચ" },
    ભાવનગર: { canonical: "Bhavnagar", gujarati: "ભાવનગર" },
    બોટાદ: { canonical: "Botad", gujarati: "બોટાદ" },
    "છોટા ઉદેપુર": { canonical: "Chhota Udepur", gujarati: "છોટા ઉદેપુર" },
    દાહોદ: { canonical: "Dahod", gujarati: "દાહોદ" },
    ડાંગ: { canonical: "Dang", gujarati: "ડાંગ" },
    "દેવભૂમિ દ્વારકા": { canonical: "Devbhoomi Dwarka", gujarati: "દેવભૂમિ દ્વારકા" },
    ગાંધીનગર: { canonical: "Gandhinagar", gujarati: "ગાંધીનગર" },
    "ગીર સોમનાથ": { canonical: "Gir Somnath", gujarati: "ગીર સોમનાથ" },
    જામનગર: { canonical: "Jamnagar", gujarati: "જામનગર" },
    જૂનાગઢ: { canonical: "Junagadh", gujarati: "જૂનાગઢ" },
    કચ્છ: { canonical: "Kachchh", gujarati: "કચ્છ" },
    ખેડા: { canonical: "Kheda", gujarati: "ખેડા" },
    મહીસાગર: { canonical: "Mahisagar", gujarati: "મહીસાગર" },
    મહેસાણા: { canonical: "Mehsana", gujarati: "મહેસાણા" },
    મોરબી: { canonical: "Morbi", gujarati: "મોરબી" },
    નર્મદા: { canonical: "Narmada", gujarati: "નર્મદા" },
    નવસારી: { canonical: "Navsari", gujarati: "નવસારી" },
    પંચમહાલ: { canonical: "Panchmahal", gujarati: "પંચમહાલ" },
    પાટણ: { canonical: "Patan", gujarati: "પાટણ" },
    પોરબંદર: { canonical: "Porbandar", gujarati: "પોરબંદર" },
    રાજકોટ: { canonical: "Rajkot", gujarati: "રાજકોટ" },
    સાબરકાંઠા: { canonical: "Sabarkantha", gujarati: "સાબરકાંઠા" },
    સુરત: { canonical: "Surat", gujarati: "સુરત" },
    સુરેન્દ્રનગર: { canonical: "Surendranagar", gujarati: "સુરેન્દ્રનગર" },
    તાપી: { canonical: "Tapi", gujarati: "તાપી" },
    વડોદરા: { canonical: "Vadodara", gujarati: "વડોદરા" },
    વલસાડ: { canonical: "Valsad", gujarati: "વલસાડ" },
};

const GUJARAT_ADJACENT_DISTRICTS: Record<string, string[]> = {
    RAJKOT: ["MORBI", "JAMNAGAR", "JUNAGADH", "AMRELI", "BOTAD", "SURENDRANAGAR", "PORBANDAR"],
    JUNAGADH: ["RAJKOT", "PORBANDAR", "GIR SOMNATH", "AMRELI"],
    AMRELI: ["RAJKOT", "JUNAGADH", "GIR SOMNATH", "BHAVNAGAR", "BOTAD"],
    JAMNAGAR: ["RAJKOT", "MORBI", "DEVBHOOMI DWARKA", "PORBANDAR"],
    MORBI: ["RAJKOT", "JAMNAGAR", "SURENDRANAGAR", "KACHCHH"],
    SURENDRANAGAR: ["RAJKOT", "MORBI", "BOTAD", "AHMEDABAD", "PATAN", "KACHCHH"],
    BHAVNAGAR: ["BOTAD", "AMRELI", "AHMEDABAD"],
    BOTAD: ["RAJKOT", "AMRELI", "BHAVNAGAR", "SURENDRANAGAR", "AHMEDABAD"],
    PORBANDAR: ["JUNAGADH", "JAMNAGAR", "DEVBHOOMI DWARKA", "RAJKOT"],
    "GIR SOMNATH": ["JUNAGADH", "AMRELI"],
    "DEVBHOOMI DWARKA": ["JAMNAGAR", "PORBANDAR"],
    KACHCHH: ["MORBI", "SURENDRANAGAR", "PATAN", "BANASKANTHA"],
    AHMEDABAD: ["GANDHINAGAR", "MEHSANA", "SURENDRANAGAR", "BOTAD", "BHAVNAGAR", "ANAND", "KHEDA"],
    GANDHINAGAR: ["AHMEDABAD", "MEHSANA", "SABARKANTHA", "ARAVALLI", "KHEDA"],
    MEHSANA: ["PATAN", "BANASKANTHA", "SABARKANTHA", "GANDHINAGAR", "AHMEDABAD"],
    PATAN: ["BANASKANTHA", "MEHSANA", "SURENDRANAGAR", "KACHCHH"],
    BANASKANTHA: ["PATAN", "MEHSANA", "SABARKANTHA", "KACHCHH"],
    SABARKANTHA: ["BANASKANTHA", "MEHSANA", "GANDHINAGAR", "ARAVALLI"],
    ARAVALLI: ["SABARKANTHA", "GANDHINAGAR", "KHEDA", "MAHISAGAR"],
    KHEDA: ["AHMEDABAD", "GANDHINAGAR", "ARAVALLI", "MAHISAGAR", "PANCHMAHAL", "ANAND", "VADODARA"],
    ANAND: ["AHMEDABAD", "KHEDA", "VADODARA", "BHARUCH"],
    MAHISAGAR: ["ARAVALLI", "KHEDA", "PANCHMAHAL", "DAHOD"],
    PANCHMAHAL: ["KHEDA", "MAHISAGAR", "DAHOD", "VADODARA", "CHHOTA UDEPUR"],
    DAHOD: ["MAHISAGAR", "PANCHMAHAL", "CHHOTA UDEPUR"],
    VADODARA: ["ANAND", "KHEDA", "PANCHMAHAL", "CHHOTA UDEPUR", "NARMADA", "BHARUCH"],
    "CHHOTA UDEPUR": ["VADODARA", "PANCHMAHAL", "DAHOD", "NARMADA"],
    BHARUCH: ["VADODARA", "ANAND", "NARMADA", "SURAT"],
    NARMADA: ["BHARUCH", "VADODARA", "CHHOTA UDEPUR", "SURAT", "TAPI"],
    SURAT: ["BHARUCH", "NARMADA", "TAPI", "NAVSARI"],
    TAPI: ["SURAT", "NARMADA", "DANG", "NAVSARI"],
    NAVSARI: ["SURAT", "TAPI", "DANG", "VALSAD"],
    VALSAD: ["NAVSARI", "DANG"],
    DANG: ["NAVSARI", "TAPI", "VALSAD"],
};

export const getDistrictDistanceTier = (userDistrictNorm: string | null, targetDistrictNorm: string): { tier: 0 | 1 | 2; order: number } => {
    if (!userDistrictNorm) {
        return { tier: 2, order: 999 };
    }
    if (userDistrictNorm === targetDistrictNorm) {
        return { tier: 0, order: 0 };
    }
    const neighbors = GUJARAT_ADJACENT_DISTRICTS[userDistrictNorm] || [];
    const idx = neighbors.indexOf(targetDistrictNorm);
    if (idx >= 0) {
        return { tier: 1, order: idx };
    }
    return { tier: 2, order: 999 };
};

const COMMODITY_MULTISCRIPT_TERMS: Record<string, string[]> = {
    GROUNDNUT: ["magfali", "magphali", "moongfali", "singdana", "sing", "mungfali", "मूंगफली", "मगफली"],
    COTTON: ["kapas", "kapaas", "rui", "कपास", "रुई"],
    "CUMIN SEED": ["jiru", "jeera", "jira", "zeera", "જીરુ", "जीरा"],
    WHEAT: ["ghau", "ghav", "gehu", "gehun", "गेहूं", "गेहूँ"],
    GRAM: ["chana", "channa", "chholia", "kabuli", "चना"],
    ONION: ["dungli", "dungri", "kanda", "pyaj", "pyaz", "ડુગળી", "प्याज", "कांदा"],
    GARLIC: ["lasan", "lahsun", "lehsun", "લસણ", "लहसुन"],
    "CASTOR SEED": ["eranda", "arandi", "divela", "એરંડા", "अरंडी"],
    SESAMUM: ["tal", "til", "તલ", "तिल"],
    BAJRA: ["bajri", "bajra", "બાજરી", "बाजरा"],
    SOYABEAN: ["soyabean", "soybean", "soya", "સોયાબીન", "सोयाबीन"],
    "TUVER (ARHAR)": ["tuver", "toor", "tur", "arhar", "તુર", "तूर", "अरहर"],
    "GREEN GRAM (MOONG)": ["mag", "moong", "mung", "મગ", "मूंग"],
    "BLACK GRAM (URAD)": ["adad", "urad", "udad", "અડદ", "उड़द"],
    "GUAR SEED": ["guvar", "gavar", "guar", "ગવાર", "ग्वार"],
    MUSTARD: ["raydo", "raido", "rai", "sarson", "રાય", "સરસવ", "सरसों", "राई"],
    CORIANDER: ["dhana", "dhaniya", "kothmir", "ધણા", "धनिया"],
    "FENNEL (VARIYALI)": ["variyali", "variali", "saunf", "sonf", "સौंफ", "वरियाली"],
    ISABGUL: ["isabgul", "isabgol", "psyllium", "ઈસબગુલ", "इसबगोल"],
    AJWAN: ["ajmo", "ajma", "ajwain", "અજમો", "अजवाइन"],
    "SUVA (DILL SEED)": ["suva", "suwa", "સુવા", "सोया"],
    "METHI SEEDS": ["methi", "મેથી", "मेथी"],
    "DRY CHILLIES": ["marcha", "mirch", "lal mirch", "મરચા", "लाल मिर्च"],
    "GREEN CHILLI": ["marcha", "lila marcha", "hari mirch", "हरी मिर्च"],
    MAIZE: ["makai", "makka", "મકાઈ", "मक्का"],
    "JOWAR (SORGHUM)": ["juvar", "jowar", "jwar", "જુવાર", "ज्वार"],
    PADDY: ["dangar", "dhan", "paddy", "ડાંગર", "धान"],
    RICE: ["chokha", "chawal", "ચોખા", "चावल"],
    RAJGIR: ["rajgaro", "rajgira", "રાજગરો", "राजगिरा"],
    POTATO: ["bataka", "batata", "aloo", "alu", "બટાટા", "आलू"],
    TOMATO: ["tameta", "tamatar", "ટમેટા", "टमाटर"],
    LEMON: ["limbu", "nimbu", "લીંબુ", "नींबू"],
    BRINJAL: ["ringan", "ringna", "baingan", "રીંગણ", "बैंगन"],
    CABBAGE: ["kobi", "kobij", "pattagobhi", "કોબી", "पत्तागोभी"],
    CAULIFLOWER: ["flower", "phulavar", "phoolgobhi", "gobhi", "ફ્લાવર", "फूलगोभी"],
    "BHINDI (OKRA)": ["bhinda", "bhindi", "ladyfinger", "ભીંડા", "भिंडी"],
    "BOTTLE GOURD": ["dudhi", "lauki", "ghiya", "દૂધી", "लौकी"],
    "BITTER GOURD": ["karela", "karela", "કારેલા", "करेला"],
    BANANA: ["kela", "kele", "કેળા", "केला"],
    MANGO: ["keri", "aam", "mango", "કેરી", "आम"],
    PAPAYA: ["papaiya", "papaya", "papita", "પપૈયા", "पपीता"],
    GUAVA: ["jamfal", "jamphal", "amrood", "જામફળ", "अमरूद"],
    "CHIKOO (SAPOTA)": ["chiku", "chikoo", "ચીકુ", "चीकू"],
    POMEGRANATE: ["dadum", "dadam", "anar", "દાડમ", "अनार"],
    "WATER MELON": ["tarbuch", "tarbuj", "તરબૂચ", "तरबूज"],
    MUSKMELON: ["sakarteti", "kharbuja", "શક્કરટેટી", "खरबूजा"],
};

const LOCATION_MULTISCRIPT_TERMS: Record<string, string[]> = {
    RAJKOT: ["rajkot", "રાજકોટ", "राजकोट"],
    GONDAL: ["gondal", "ગોંડલ", "गोंडल"],
    JASDAN: ["jasdan", "જસદણ", "जसदण"],
    JETPUR: ["jetpur", "જેતપુર", "जेतपुर"],
    UNJHA: ["unjha", "ઉંઝા", "ઊંઝા", "उंझा"],
    AMRELI: ["amreli", "અમરેલી", "अमरेली"],
    JUNAGADH: ["junagadh", "junagarh", "જૂનાગઢ", "જુનાગઢ", "जूनागढ़"],
    JAMNAGAR: ["jamnagar", "જામનગર", "जामनगर"],
    BHAVNAGAR: ["bhavnagar", "ભાવનગર", "भावनगर"],
    BOTAD: ["botad", "બોટાદ", "बोटाद"],
    MORBI: ["morbi", "મોરબી", "मोरबी"],
    SURENDRANAGAR: ["surendranagar", "વઢવાણ", "vadhvan", "wadhwan", "સુરેન્દ્રનગર", "सुरेंद्रनगर"],
    PORBANDAR: ["porbandar", "પોરબંદર", "पोरबंदर"],
    BANASKANTHA: ["banaskantha", "banaskanth", "palanpur", "deesa", "disa", "dhanera", "બનાસકાંઠા", "डीसा", "बनासकांठा"],
    DEESA: ["deesa", "disa", "ડીસા", "डीसा"],
    MEHSANA: ["mehsana", "mahesana", "unjha", "visnagar", "vijapur", "મહેસાણા", "मेहसाणा"],
    PATAN: ["patan", "siddhpur", "પાટણ", "पाटन"],
    SABARKANTHA: ["sabarkantha", "himatnagar", "himmatnagar", "idar", "સાબરકાંઠા", "हिम्मतनगर"],
    AHMEDABAD: ["ahmedabad", "amdavad", "amadavad", "અમદાવાદ", "अहमदाबाद"],
    GANDHINAGAR: ["gandhinagar", "kalol", "dehgam", "mansa", "ગાંધીનગર", "गांधीनगर"],
    SURAT: ["surat", "સુરત", "सूरत"],
    VADODARA: ["vadodara", "baroda", "padra", "વડોદરા", "बड़ौदा", "वडोदरा"],
    ANAND: ["anand", "આણંદ", "आनंद"],
    BHARUCH: ["bharuch", "ભરૂચ", "भरूच"],
    DAHOD: ["dahod", "દાહોદ", "दाहोद"],
    KACHCHH: ["kachchh", "kutch", "bhuj", "ભુજ", "કચ્છ", "कच्छ"],
};

export const getCommoditySearchTerms = (name: string, nameGujarati?: string | null, aliases: string[] = []): string[] => {
    const terms = new Set<string>([name, ...(nameGujarati ? [nameGujarati] : []), ...aliases]);
    const extra = COMMODITY_MULTISCRIPT_TERMS[normalizeTextToken(name)] || [];
    for (const item of extra) {
        terms.add(item);
    }
    return Array.from(terms).filter(Boolean);
};

export const getYardSearchTerms = (name: string, nameGujarati: string | null | undefined, district: string, districtGujarati: string | null | undefined): string[] => {
    const terms = new Set<string>([name, district, ...(nameGujarati ? [nameGujarati] : []), ...(districtGujarati ? [districtGujarati] : [])]);
    const upperAll = `${normalizeTextToken(name)} ${normalizeTextToken(district)}`;
    for (const [key, list] of Object.entries(LOCATION_MULTISCRIPT_TERMS)) {
        if (upperAll.includes(key)) {
            for (const item of list) {
                terms.add(item);
            }
        }
    }
    if (/VEG|FRUIT|SUB\s*YARD/.test(upperAll)) {
        terms.add("shakbhaji");
        terms.add("sakbhaji");
        terms.add("sabji");
        terms.add("શાકભાજી");
        terms.add("सब्जी");
    }
    return Array.from(terms).filter(Boolean);
};

const YARD_TOWN_GUJARATI_MAP: Record<string, string> = {
    RAJKOT: "રાજકોટ",
    GONDAL: "ગોંડલ",
    JASDAN: "જસદણ",
    JETPUR: "જેતપુર",
    DHORAJI: "ધોરાજી",
    UPLETA: "ઉપલેટા",
    UNJHA: "ઊંઝા",
    VISNAGAR: "વિસનગર",
    VIJAPUR: "વિજાપુર",
    MEHSANA: "મહેસાણા",
    KADI: "કડી",
    PATAN: "પાટણ",
    SIDHPUR: "સિદ્ધપુર",
    DEESA: "ડીસા",
    DHANERA: "ધાનેરા",
    PALANPUR: "પાલનપુર",
    THARAD: "થરાદ",
    BHABHAR: "ભાભર",
    AMRELI: "અમરેલી",
    SAVARKUNDLA: "સાવરકુંડલા",
    BABRA: "બાબરા",
    DHARI: "ધારી",
    BAGASARA: "બગસરા",
    JAMNAGAR: "જામનગર",
    KALAVAD: "કાલાવડ",
    JAMJODHPUR: "જામજોધપુર",
    DHROL: "ધ્રોલ",
    JUNAGADH: "જૂનાગઢ",
    KESHOD: "કેશોદ",
    VISAVADAR: "વિસાવદર",
    MANGROL: "માંગરોળ",
    VERAVAL: "વેરાવળ",
    KODINAR: "કોડીનાર",
    TALALA: "તાલાલા",
    BHAVNAGAR: "ભાવનગર",
    MAHUVA: "મહુવા",
    TALAJA: "તળાજા",
    PALITANA: "પાલિતાણા",
    BOTAD: "બોટાદ",
    MORBI: "મોરબી",
    WANKANER: "વાંકાનેર",
    HALVAD: "હળવદ",
    SURENDRANAGAR: "સુરેન્દ્રનગર",
    WADHWAN: "વઢવાણ",
    VADHVAN: "વઢવાણ",
    DHRANGADHRA: "ધ્રાંગધ્રા",
    PORBANDAR: "પોરબંદર",
    BHUJ: "ભુજ",
    ANJAR: "અંજાર",
    GANDHIDHAM: "ગાંધીધામ",
    HIMATNAGAR: "હિંમતનગર",
    IDAR: "ઇડર",
    TALOD: "તલોદ",
    MODASA: "મોડાસા",
    DEHGAM: "દહેગામ",
    KALOL: "કલોલ",
    MANSA: "માણસા",
    AHMEDABAD: "અમદાવાદ",
    SANAND: "સાણંદ",
    BAVLA: "બાવળા",
    DHANDHUKA: "ધંધુકા",
    VIRAMGAM: "વિરમગામ",
    ANAND: "આણંદ",
    BORSAD: "બોરસદ",
    NADIAD: "નડિયાદ",
    KAPADVANJ: "કપડવંજ",
    DAHOD: "દાહોદ",
    GODHRA: "ગોધરા",
    VADODARA: "વડોદરા",
    PADRA: "પાદરા",
    BHARUCH: "ભરૂચ",
    JAMBUSAR: "જંબુસર",
    SURAT: "સુરત",
    VYARA: "વ્યારા",
    VALOD: "વાલોડ",
    NAVSARI: "નવસારી",
    BILIMORA: "બીલીમોરા",
};

const SUB_YARD_QUALIFIER_GUJARATI_MAP: Record<string, string> = {
    BHILDI: "ભીલડી",
    VICHHIYA: "વિંછિયા",
    GOJJARIYA: "ગોઝારિયા",
    "CHIMANBHAI PATAL MARKET VASANA": "વાસણા",
    VASANA: "વાસણા",
};

export const normalizeTextToken = (value?: string | null): string => {
    return String(value ?? "")
        .trim()
        .replace(/\s+/g, " ")
        .toUpperCase();
};

export const normalizeDistrictMeta = (rawDistrict: string): { district: string; normalizedDistrict: string; districtGujarati: string | null } => {
    const cleaned = String(rawDistrict || "")
        .trim()
        .replace(/\s+/g, " ");
    const token = cleaned.toUpperCase();
    const mapped = DISTRICT_CANONICAL_MAP[token];
    if (mapped) {
        return {
            district: mapped.canonical,
            normalizedDistrict: mapped.canonical.toUpperCase(),
            districtGujarati: mapped.gujarati,
        };
    }

    const noParenToken = token.replace(/\(.*\)/g, "").trim();
    const mappedBase = DISTRICT_CANONICAL_MAP[noParenToken];
    if (mappedBase) {
        return {
            district: mappedBase.canonical,
            normalizedDistrict: mappedBase.canonical.toUpperCase(),
            districtGujarati: mappedBase.gujarati,
        };
    }

    return {
        district: cleaned || "Unknown",
        normalizedDistrict: (cleaned || "Unknown").toUpperCase(),
        districtGujarati: null,
    };
};

export const inferYardGujaratiName = (rawMarketName: string, districtGujarati: string | null): string | null => {
    const upper = normalizeTextToken(rawMarketName);
    const parenMatch = /\(([^)]+)\)/.exec(upper);
    const parenRaw = parenMatch ? parenMatch[1].trim() : "";

    const baseCleaned = upper
        .replace(/\bTHE AGRICULTURAL PRODUCE MARKET COMMITTEE[-\s]*/g, "")
        .replace(/\bAGRICULTURAL PRODUCE MARKET COMMITTEE[-\s]*/g, "")
        .replace(/\bAPMC\b/g, "")
        .replace(/\(.*\)/g, "")
        .trim();

    let townGujarati: string | null = YARD_TOWN_GUJARATI_MAP[baseCleaned] ?? null;
    if (!townGujarati) {
        for (const word of baseCleaned.split(/[\s/-]+/)) {
            if (word && YARD_TOWN_GUJARATI_MAP[word]) {
                townGujarati = YARD_TOWN_GUJARATI_MAP[word];
                break;
            }
        }
    }

    if (townGujarati) {
        if (/VEG|FRUIT|SUB\s*YARD/.test(parenRaw) || /VEG\s*(?:SUB)?\s*YARD|VEG\.?\s*MARKET/.test(upper)) {
            return `${townGujarati} (શાકભાજી યાર્ડ)`;
        }
        if (parenRaw) {
            const subGu = SUB_YARD_QUALIFIER_GUJARATI_MAP[parenRaw];
            if (subGu) {
                return `${townGujarati} (${subGu})`;
            }
            if (!/^DIST\.?/i.test(parenRaw)) {
                const readableParen = parenRaw.charAt(0) + parenRaw.slice(1).toLowerCase();
                return `${townGujarati} (${readableParen})`;
            }
        }
        return `${townGujarati} માર્કેટ યાર્ડ`;
    }

    if (districtGujarati) {
        const cleanEn = rawMarketName
            .replace(/\bThe Agricultural Produce Market Committee[-\s]*/gi, "")
            .replace(/\bAPMC\b/gi, "")
            .trim();
        return `${cleanEn} (${districtGujarati})`;
    }

    return null;
};

export const matchCommoditySpec = (rawCommodity: string): ISeedCommoditySpec | null => {
    const token = normalizeTextToken(rawCommodity);
    for (const spec of INITIAL_COMMODITY_SPECS) {
        if (spec.name.toUpperCase() === token || spec.aliases.some((alias) => alias.toUpperCase() === token)) {
            return spec;
        }
    }

    const strippedToken = token.replace(/\(.*\)/g, "").trim();
    for (const spec of INITIAL_COMMODITY_SPECS) {
        if (spec.name.toUpperCase() === strippedToken || spec.aliases.some((alias) => alias.toUpperCase() === strippedToken)) {
            return spec;
        }
    }

    return null;
};

export const convertQuintalValue = (pricePerQuintal: number, unit: MANDI_PRICE_UNIT): number => {
    const safePrice = Number(pricePerQuintal) || 0;
    const raw = unit === MANDI_PRICE_UNIT.MAN ? safePrice / 5 : safePrice;
    return Math.round(raw * 100) / 100;
};

export const buildConvertedPrices = (minPerQuintal: number, maxPerQuintal: number, modalPerQuintal: number, unit: MANDI_PRICE_UNIT = MANDI_PRICE_UNIT.MAN) => {
    const meta = UNIT_METADATA[unit] || UNIT_METADATA[MANDI_PRICE_UNIT.MAN];
    return {
        unit: meta.unit,
        unitLabel: meta.label,
        unitLabelGujarati: meta.labelGujarati,
        minPrice: convertQuintalValue(minPerQuintal, meta.unit),
        maxPrice: convertQuintalValue(maxPerQuintal, meta.unit),
        modalPrice: convertQuintalValue(modalPerQuintal, meta.unit),
        minPricePerQuintal: Math.round(Number(minPerQuintal) * 100) / 100,
        maxPricePerQuintal: Math.round(Number(maxPerQuintal) * 100) / 100,
        modalPricePerQuintal: Math.round(Number(modalPerQuintal) * 100) / 100,
    };
};

export const parseAgmarknetDate = (rawDate: string): { arrivalDate: Date; arrivalDateStr: string } | null => {
    const raw = String(rawDate ?? "").trim();
    if (!raw) {
        return null;
    }

    const ddmmyyyy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(raw);
    if (ddmmyyyy) {
        const day = Number(ddmmyyyy[1]);
        const month = Number(ddmmyyyy[2]);
        const year = Number(ddmmyyyy[3]);
        const date = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(date.getTime()) && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
            return {
                arrivalDate: date,
                arrivalDateStr: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
            };
        }
        return null;
    }

    const yyyymmdd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(raw);
    if (yyyymmdd) {
        const year = Number(yyyymmdd[1]);
        const month = Number(yyyymmdd[2]);
        const day = Number(yyyymmdd[3]);
        const date = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(date.getTime()) && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
            return {
                arrivalDate: date,
                arrivalDateStr: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
            };
        }
    }

    return null;
};

export const formatIsoToDdMmYyyy = (isoDateStr: string): string => {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDateStr);
    if (!parts) {
        return isoDateStr;
    }
    return `${parts[3]}/${parts[2]}/${parts[1]}`;
};

export const getCurrentIstDateStr = (referenceDate: Date = new Date()): string => {
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });
    return formatter.format(referenceDate);
};

export const shiftIsoDate = (isoDateStr: string, deltaDays: number): string => {
    const parsed = parseAgmarknetDate(isoDateStr);
    const base = parsed ? parsed.arrivalDate : new Date();
    const shifted = new Date(base.getTime() + deltaDays * 24 * 60 * 60 * 1000);
    return shifted.toISOString().slice(0, 10);
};

export const parseRawAgmarknetRow = (rawRow: Record<string, unknown>, resourceId: string): TRawAgmarknetRecord | null => {
    const state = String(rawRow.state ?? rawRow.State ?? "").trim();
    const district = String(rawRow.district ?? rawRow.District ?? "").trim();
    const market = String(rawRow.market ?? rawRow.Market ?? "").trim();
    const commodity = String(rawRow.commodity ?? rawRow.Commodity ?? "").trim();
    const variety = String(rawRow.variety ?? rawRow.Variety ?? "Other").trim() || "Other";
    const grade = String(rawRow.grade ?? rawRow.Grade ?? "FAQ").trim() || "FAQ";
    const arrivalDateRaw = String(rawRow.arrival_date ?? rawRow.Arrival_Date ?? "").trim();

    if (!state || !market || !commodity || !arrivalDateRaw) {
        return null;
    }

    const parsedDate = parseAgmarknetDate(arrivalDateRaw);
    if (!parsedDate) {
        return null;
    }

    const minPricePerQuintal = Number(rawRow.min_price ?? rawRow.Min_Price);
    const maxPricePerQuintal = Number(rawRow.max_price ?? rawRow.Max_Price);
    const modalPricePerQuintal = Number(rawRow.modal_price ?? rawRow.Modal_Price);

    if (!Number.isFinite(minPricePerQuintal) || !Number.isFinite(maxPricePerQuintal) || !Number.isFinite(modalPricePerQuintal)) {
        return null;
    }
    if (minPricePerQuintal < 0 || maxPricePerQuintal < 0 || modalPricePerQuintal <= 0) {
        return null;
    }

    const rawQty = rawRow.arrival_quantity ?? rawRow.Arrival_Quantity ?? rawRow.arrivals ?? null;
    const parsedQty = rawQty !== null && rawQty !== undefined && String(rawQty).trim() !== "" ? Number(rawQty) : null;
    const arrivalQuantity = parsedQty !== null && Number.isFinite(parsedQty) && parsedQty >= 0 ? parsedQty : null;

    const commodityCode = rawRow.commodity_code ?? rawRow.Commodity_Code;
    const sourceRecordId = commodityCode !== undefined && commodityCode !== null ? String(commodityCode) : null;

    return {
        state,
        district: district || "Unknown",
        market,
        commodity,
        variety,
        grade,
        arrivalDateStr: parsedDate.arrivalDateStr,
        arrivalDate: parsedDate.arrivalDate,
        minPricePerQuintal,
        maxPricePerQuintal,
        modalPricePerQuintal,
        arrivalQuantity,
        sourceResourceId: resourceId,
        sourceRecordId,
    };
};

export const buildSortComparatorValue = (item: { modalPricePerQuintal: number; minPricePerQuintal: number; maxPricePerQuintal: number; yardName: string }, sortBy: MANDI_SORT_BY): number | string => {
    switch (sortBy) {
        case MANDI_SORT_BY.MIN_PRICE:
            return item.minPricePerQuintal;
        case MANDI_SORT_BY.MAX_PRICE:
            return item.maxPricePerQuintal;
        case MANDI_SORT_BY.MARKET_NAME:
            return item.yardName.toLowerCase();
        default:
            return item.modalPricePerQuintal;
    }
};

export const compareMandiSortItems = <
    T extends {
        modalPricePerQuintal: number;
        minPricePerQuintal: number;
        maxPricePerQuintal: number;
        yardName: string;
    },
>(
    a: T,
    b: T,
    sortBy: MANDI_SORT_BY = MANDI_SORT_BY.MODAL_PRICE,
    sortOrder: MANDI_SORT_ORDER = MANDI_SORT_ORDER.DESC,
): number => {
    const valA = buildSortComparatorValue(a, sortBy);
    const valB = buildSortComparatorValue(b, sortBy);
    const multiplier = sortOrder === MANDI_SORT_ORDER.ASC ? 1 : -1;

    if (typeof valA === "string" && typeof valB === "string") {
        return valA.localeCompare(valB) * multiplier;
    }
    return (Number(valA) - Number(valB)) * multiplier;
};
