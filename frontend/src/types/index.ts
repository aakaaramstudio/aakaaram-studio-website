export type CustomizationFieldType =
  | 'text'
  | 'select'
  | 'color'
  | 'radio'
  | 'size'
  | 'multiselect'
  | 'image_upload'
  | 'file_upload'
  | 'textarea';

export interface CustomizationOption {
  label: string;
  value: string;
  hex?: string;
  price_delta: number;
}

export interface CustomizationField {
  id: number;
  field_key: string;
  label: string;
  field_type: CustomizationFieldType;
  is_required: boolean;
  placeholder?: string | null;
  help_text?: string | null;
  options: CustomizationOption[];
  base_price_delta: number;
  max_length?: number | null;
  sort_order: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: 'customer' | 'admin';
  is_active?: number;
  created_at?: string;
}

export interface UserAddress {
  id: number;
  label: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2?: string | null;
  city: string;
  state: string;
  pin_code: string;
  country: string;
  is_default: number | boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  image_url?: string | null;
  sort_order: number;
  is_active?: number;
  product_count?: number;
}

export interface ProductImage {
  id?: number;
  image_url: string;
  alt_text?: string | null;
  sort_order?: number;
  is_primary?: number | boolean;
}

export interface ProductSummary {
  id: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  sku: string;
  name: string;
  slug: string;
  short_description?: string | null;
  price_inr: number;
  discount_price_inr: number | null;
  effective_price_inr: number;
  dimensions?: string | null;
  weight_grams?: number | null;
  available_colors: string[];
  material: string;
  manufacturing_days: string;
  stock_qty: number;
  stock_status: 'in_stock' | 'made_to_order' | 'out_of_stock';
  shipping_info?: string | null;
  is_customizable: boolean;
  is_featured: boolean;
  is_bestseller: boolean;
  is_published?: boolean;
  is_sample?: boolean;
  related_product_ids?: number[];
  primary_image: string;
  created_at?: string;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  specifications: Record<string, string> | unknown[];
  images: ProductImage[];
  tags: { id: number; name: string; slug: string }[];
  customization_fields: CustomizationField[];
}

export interface UploadedFileMeta {
  label?: string;
  original_name: string;
  stored_path: string;
  url: string;
  size_bytes?: number;
  mime_type?: string;
  extension?: string;
  access_token?: string;
}

export interface CartItem {
  id: number;
  product_id: number;
  sku: string;
  name: string;
  slug: string;
  primary_image: string;
  quantity: number;
  selected_color?: string | null;
  is_customizable: boolean;
  is_published?: boolean;
  manufacturing_days: string;
  stock_status: string;
  stock_qty?: number;
  customizations: Record<string, { label: string; type: string; value: string | string[]; raw?: string | string[]; hex?: string | null; price_delta: number }>;
  uploaded_files: Record<string, UploadedFileMeta>;
  unit_base_price: number;
  unit_customization_price: number;
  unit_total_price: number;
  line_total: number;
}

export interface CartSummary {
  item_count: number;
  subtotal_inr: number;
  customization_total_inr: number;
  merchandise_total_inr: number;
  discount_inr: number;
  applied_coupon: string | null;
  coupon_error?: string | null;
  shipping_inr: number;
  free_shipping_threshold_inr: number;
  tax_inr: number;
  prices_include_gst: boolean;
  gst_rate_percent: number;
  total_inr: number;
}

export interface CartPayload {
  cart_token: string | null;
  items: CartItem[];
  summary: CartSummary;
}

export type OrderStage =
  | 'order_placed'
  | 'payment_confirmed'
  | 'processing'
  | 'printing_in_progress'
  | 'quality_check'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  id: number;
  product_id: number | null;
  sku: string;
  product_name: string;
  product_image?: string | null;
  unit_base_price: number;
  customization_price: number;
  quantity: number;
  line_total: number;
  selected_color?: string | null;
  customization_snapshot: {
    customizations?: CartItem['customizations'];
    uploaded_files?: CartItem['uploaded_files'];
  };
}

export interface Order {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: {
    address_line1: string;
    address_line2?: string;
    city: string;
    state: string;
    pin_code: string;
    country: string;
  };
  order_notes?: string | null;
  subtotal_inr: number;
  customization_total_inr: number;
  discount_inr: number;
  coupon_code?: string | null;
  shipping_inr: number;
  tax_inr: number;
  total_inr: number;
  payment_method: 'razorpay' | 'cod' | 'manual_upi' | 'order_request';
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded' | 'awaiting_verification';
  upi_utr_reference?: string | null;
  order_status: OrderStage;
  tracking_number?: string | null;
  courier_name?: string | null;
  shipping_notes?: string | null;
  estimated_delivery?: string | null;
  created_at: string;
  items?: OrderItem[];
  status_history?: { status: string; note?: string; changed_by?: string; created_at: string }[];
}

export interface CustomInquiry {
  id: number;
  inquiry_number: string;
  name: string;
  phone: string;
  email: string;
  description: string;
  dimensions?: string | null;
  material?: string | null;
  color?: string | null;
  quantity: number;
  budget_inr?: string | null;
  instructions?: string | null;
  files?: UploadedFileMeta[];
  status: 'pending' | 'reviewing' | 'quoted' | 'accepted' | 'rejected' | 'completed';
  quoted_amount_inr?: number | null;
  admin_notes?: string | null;
  created_at: string;
}

export interface Banner {
  id: number;
  slot: 'hero' | 'custom_promo' | 'announcement';
  title: string;
  subtitle?: string | null;
  description?: string | null;
  image_url?: string | null;
  cta_primary_text?: string | null;
  cta_primary_link?: string | null;
  cta_secondary_text?: string | null;
  cta_secondary_link?: string | null;
  is_active: number | boolean;
  sort_order: number;
}

export interface SiteSettings {
  general: {
    brand_name: string;
    tagline: string;
    email: string;
    phone: string;
    whatsapp: string;
    instagram_handle: string;
    instagram_url: string;
    location: string;
    currency: string;
    currency_symbol: string;
    country: string;
  };
  shipping: {
    flat_rate_inr: number;
    free_shipping_threshold_inr: number;
    cod_fee_inr: number;
    estimated_domestic_days: string;
    note?: string;
  };
  tax: {
    gst_enabled: boolean;
    gst_rate_percent: number;
    prices_include_gst: boolean;
    gstin?: string;
  };
  payment: {
    razorpay_enabled: boolean;
    razorpay_mode: string;
    razorpay_key_id?: string;
    cod_enabled: boolean;
    manual_upi_enabled: boolean;
    manual_upi_id?: string;
    manual_upi_name?: string;
    manual_upi_qr_url?: string;
    order_request_enabled: boolean;
    future_payment_note?: string;
  };
  seo: {
    site_title: string;
    meta_description: string;
    google_analytics_id?: string;
    google_search_console_token?: string;
  };
  instagram_gallery: {
    image_url: string;
    caption: string;
    link: string;
  }[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface Coupon {
  id: number;
  code: string;
  description?: string | null;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_order_inr: number;
  max_discount_inr?: number | null;
  usage_limit?: number | null;
  used_count: number;
  expires_at?: string | null;
  is_active: number | boolean;
  created_at?: string;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  subject?: string | null;
  message: string;
  status: 'new' | 'replied' | 'archived';
  created_at: string;
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  created_at: string;
}
