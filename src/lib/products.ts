export type Product = {
  id: string;
  name: string;
  category: string;
  description: string;
  priceRub: number;
  bestseller?: boolean;
  imageUrl?: string | null;
  stockQty?: number;
  createdAt?: number;
  isNew?: boolean;
};

export const initialProducts: Product[] = [
  {
    id: "earrings-rassvet",
    name: "Серьги «Рассвет»",
    category: "Серьги",
    description: "Легкие серьги с перламутром и ювелирной сталью.",
    priceRub: 3200,
    bestseller: true
  },
  {
    id: "bracelet-teplyj-pesok",
    name: "Браслет «Теплый песок»",
    category: "Браслеты",
    description: "Натуральный камень, ручная огранка и прочный замок.",
    priceRub: 2800
  },
  {
    id: "ring-sozvezdie",
    name: "Кольцо «Созвездие»",
    category: "Кольца",
    description: "Регулируемое кольцо с вставкой из лунного камня.",
    priceRub: 3600
  },
  {
    id: "necklace-lunnyj-svet",
    name: "Колье «Лунный свет»",
    category: "Колье",
    description: "Речной жемчуг и позолота 18К в подарочной упаковке.",
    priceRub: 4900,
    bestseller: true
  }
];

export const formatRub = (amount: number) =>
  new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
