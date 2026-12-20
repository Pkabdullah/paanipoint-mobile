export type DeliveryPricingMode = 'free' | 'flat' | 'custom';

export interface DeliveryPricingConfig {
  mode: DeliveryPricingMode;
  flatFee: number;
  zoneFees: Record<string, number>;
}