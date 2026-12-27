/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Streamlined Single-Page Per-Store Product Form (Add & Edit)
 * Step 1: Select one of the 5 stores -> Step 2: Unified specialized form in one place.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  Camera,
  Image as ImageIcon,
  Trash2,
  Plus,
  Sliders,
  Layers,
  DollarSign,
  Package,
  CheckCircle2,
  AlertTriangle,
  Check,
  Flame,
  Zap,
  Sparkles,
  Gift,
  Heart,
  Ruler,
  ChevronDown,
  ChevronUp,
  Wand2,
} from 'lucide-react';
import {
  Product,
  ProductVariant,
  StoreId,
  Category,
  CustomAttributeDefinition,
} from '../../types';
import { StorageService, generateUniqueId } from '../../services/storage';
import { uploadMediaFile } from '../../services/mediaService';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { getStoreTheme } from '../../utils/storeThemes';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit?: Product | null;
  editingProduct?: Product | null;
  initialStoreId?: StoreId;
  onProductSaved: (savedProduct: Product) => void;
}

interface VariantOptionGroup {
  id: string;
  name: string;
  values: string[];
}

const STORE_SPECIALTY_META: Record<
  StoreId,
  {
    subCategorySuggestions: string[];
    customSectionTitle: string;
    customSectionHint: string;
    defaultImage: string;
    defaultUnit: string;
    variantPlaceholder: string;
  }
> = {
  shisha: {
    subCategorySuggestions: ['شيشة كاملة', 'رأس فخار/سيليكون', 'فحم طبيعي', 'لي طبي/سيليكون', 'إكسسوارات شيشة'],
    customSectionTitle: 'مواصفات الشيشة ومستلزماتها',
    customSectionHint: 'حدد الارتفاع، الخامة، عدد الليات، وبلد المنشأ بدقة لوضوح مواصفات الشيشة للعميل.',
    defaultImage: '/assets/images/store_shisha_luxury_1790188141619.jpg',
    defaultUnit: 'حبة',
    variantPlaceholder: 'اللون أو المقاس (مثال: ذهبي، فضي، أسود)',
  },
  vape: {
    subCategorySuggestions: ['أجهزة بود', 'نكهات سالت نيكوتين', 'نكهات شيشة إلكترونية', 'كويلات وبودات', 'بطاريات وشواحن'],
    customSectionTitle: 'المواصفات التقنية للفيب والنكهات',
    customSectionHint: 'أدخل قدرة الواط، المقاومة، نسبة النيكوتين أو عدد السحبات حسب نوع الجهاز أو النكهة.',
    defaultImage: '/assets/images/store_vape_modern_1790188151910.jpg',
    defaultUnit: 'حبة',
    variantPlaceholder: 'النكهة أو المقاومة (مثال: 0.6 أوم، مانجو آيس)',
  },
  perfume: {
    subCategorySuggestions: ['دهن عود صافي', 'عطور فرنسية/شرقية', 'بخور ومعمول', 'مسك أبيض وملكي', 'مباخر وفواحات'],
    customSectionTitle: 'مواصفات العطر والعود',
    customSectionHint: 'وضح حجم العبوة أو التولة، درجة التركيز، النوتات العطرية والفئة المناسبة.',
    defaultImage: '/assets/images/store_perfume_oud_1790188162019.jpg',
    defaultUnit: 'تولة',
    variantPlaceholder: 'الحجم أو التولة (مثال: ربع تولة، 50 مل، 100 مل)',
  },
  boutique: {
    subCategorySuggestions: ['باقة ورد طبيعي', 'بوكس ورد وهدايا', 'ورد دائم وهدايا فاخرة', 'تحف ومقتنيات', 'تغليف وتنسيق خاص'],
    customSectionTitle: 'مواصفات الباقة والهدية',
    customSectionHint: 'حدد المناسبة الملائمة، الخامة أو نوع الورد، والأبعاد والألوان للعرض الراقي.',
    defaultImage: '/assets/images/store_boutique_gifts_1790188172111.jpg',
    defaultUnit: 'طقم',
    variantPlaceholder: 'حجم الباقة أو اللون (مثال: باقة وسط، باقة ملكية)',
  },
  pets: {
    subCategorySuggestions: ['طعام قطط جاف', 'طعام قطط رطب', 'رمل ومعقمات', 'أطواق ومقاود', 'ألعاب ومستلزمات'],
    customSectionTitle: 'مواصفات تغذية ومستلزمات الحيوانات الأليفة',
    customSectionHint: 'حدد نوع الحيوان الأليف، المرحلة العمرية، الوزن الصافي، والغرض الغذائي أو الصحي.',
    defaultImage: '/assets/images/store_pets_luxury_1790188182688.jpg',
    defaultUnit: 'كيلوجرام',
    variantPlaceholder: 'الوزن أو النكهة (مثال: 2 كجم دجاج، 4 كجم سلمون)',
  },
};

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  productToEdit,
  editingProduct,
  initialStoreId,
  onProductSaved,
}) => {
  const activeProduct = productToEdit || editingProduct || null;
  const { stores, currentUser, showToast, settings } = useApp();
  const { can } = useAuth();
  const currencySymbol = settings?.currency || 'ر.ي';
  const isStockOnlyMode = !!activeProduct && !can('products.edit') && can('products.stock');

  const [categories, setCategories] = useState<Category[]>([]);
  const [attributeDefinitions, setAttributeDefinitions] = useState<CustomAttributeDefinition[]>([]);

  // Core Single-Screen Form State
  const [storeId, setStoreId] = useState<StoreId>('perfume');
  const [nameAr, setNameAr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [brand, setBrand] = useState('عالم الباشا');
  const [shortDesc, setShortDesc] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [unit, setUnit] = useState('حبة');
  const [status, setStatus] = useState<'active' | 'draft' | 'archived'>('active');

  // Pricing & Stock
  const [sellingPrice, setSellingPrice] = useState<number>(15000);
  const [costPrice, setCostPrice] = useState<number>(10000);
  const [comparePrice, setComparePrice] = useState<number>(0);
  const [stock, setStock] = useState<number>(20);
  const [minStockThreshold, setMinStockThreshold] = useState<number>(5);
  const [allowBackorder, setAllowBackorder] = useState<boolean>(false);

  // Images: Main Product Image + Additional Gallery
  const [mainImage, setMainImage] = useState<string>('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [isUploadingMain, setIsUploadingMain] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);
  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const mainCameraInputRef = useRef<HTMLInputElement>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);

  // Store-Specific Custom Attributes
  const [customAttributesValues, setCustomAttributesValues] = useState<Record<string, any>>({});
  const [newAttrModalOpen, setNewAttrModalOpen] = useState(false);
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrType, setNewAttrType] = useState<'text' | 'select' | 'number'>('text');
  const [newAttrOptions, setNewAttrOptions] = useState('');

  // Optional Advanced Drawer (Variants + Home Display Badges)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [hasVariants, setHasVariants] = useState(false);
  const [variantGroups, setVariantGroups] = useState<VariantOptionGroup[]>([
    { id: 'vg-1', name: 'الخيار', values: [] },
  ]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupValueInputs, setNewGroupValueInputs] = useState<Record<string, string>>({});
  const [generatedVariants, setGeneratedVariants] = useState<ProductVariant[]>([]);

  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestseller, setIsBestseller] = useState(false);
  const [isNewItem, setIsNewItem] = useState(true);
  const [showOnHome, setShowOnHome] = useState(true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  const generateUniqueSku = () => {
    const existingProducts = StorageService.getProducts();
    const existingSkus = new Set<string>();
    existingProducts.forEach((p) => {
      if (p.sku) existingSkus.add(p.sku.toLowerCase().trim());
      p.variants?.forEach((v) => {
        if (v.sku) existingSkus.add(v.sku.toLowerCase().trim());
      });
    });
    let candidate = '';
    do {
      candidate = `BSH-${Math.floor(100000 + Math.random() * 900000)}`;
    } while (existingSkus.has(candidate.toLowerCase()));
    return candidate;
  };

  const generateUniqueBarcode = () => {
    const existingProducts = StorageService.getProducts();
    const existingBarcodes = new Set<string>();
    existingProducts.forEach((p) => {
      if (p.barcode) existingBarcodes.add(p.barcode.toLowerCase().trim());
      p.variants?.forEach((v) => {
        if (v.barcode) existingBarcodes.add(v.barcode.toLowerCase().trim());
      });
    });
    let candidate = '';
    do {
      candidate = `628${Math.floor(100000000 + Math.random() * 900000000)}`;
    } while (existingBarcodes.has(candidate.toLowerCase()));
    return candidate;
  };

  const checkSkuUniquenessLive = (candidateSku: string): { unique: boolean; conflictItem?: string } => {
    const clean = candidateSku.trim().toLowerCase();
    if (!clean) return { unique: true };
    const products = StorageService.getProducts();
    const excludeId = activeProduct?.id;
    for (const p of products) {
      if (excludeId && p.id === excludeId) continue;
      if (p.sku && p.sku.toLowerCase().trim() === clean) return { unique: false, conflictItem: p.nameAr };
      if (p.variants) {
        for (const v of p.variants) {
          if (v.sku && v.sku.toLowerCase().trim() === clean) {
            return { unique: false, conflictItem: `${p.nameAr} (${v.title})` };
          }
        }
      }
    }
    return { unique: true };
  };

  const checkBarcodeUniquenessLive = (candidateBarcode: string): { unique: boolean; conflictItem?: string } => {
    const clean = candidateBarcode.trim().toLowerCase();
    if (!clean) return { unique: true };
    const products = StorageService.getProducts();
    const excludeId = activeProduct?.id;
    for (const p of products) {
      if (excludeId && p.id === excludeId) continue;
      if (p.barcode && p.barcode.toLowerCase().trim() === clean) return { unique: false, conflictItem: p.nameAr };
      if (p.variants) {
        for (const v of p.variants) {
          if (v.barcode && v.barcode.toLowerCase().trim() === clean) {
            return { unique: false, conflictItem: `${p.nameAr} (${v.title})` };
          }
        }
      }
    }
    return { unique: true };
  };

  // Load Categories & Store-Specific Custom Attributes whenever storeId changes
  useEffect(() => {
    const cats = StorageService.getCategories(storeId);
    setCategories(cats);
    if (!activeProduct || !cats.some((c) => c.id === categoryId)) {
      setCategoryId(cats[0]?.id || '');
    }
    setAttributeDefinitions(StorageService.getCustomAttributeDefinitions(storeId));
  }, [storeId]);

  // Populate or Reset Form on Open
  useEffect(() => {
    if (!isOpen) return;

    if (activeProduct) {
      const sId = activeProduct.storeId || initialStoreId || 'perfume';
      setStoreId(sId);
      setNameAr(activeProduct.nameAr || '');
      setCategoryId(activeProduct.categoryId || '');
      setSubCategory(activeProduct.subCategoryId || '');
      setBrand(activeProduct.brand || 'عالم الباشا');
      setShortDesc(activeProduct.shortDescription || '');
      setDescription(activeProduct.description || '');
      setSku(activeProduct.sku || '');
      setBarcode(activeProduct.barcode || '');
      setUnit(activeProduct.unit || 'حبة');
      setStatus(activeProduct.status || 'active');

      const mainImg = activeProduct.mainImage || STORE_SPECIALTY_META[sId].defaultImage;
      setMainImage(mainImg);
      const extras = (activeProduct.gallery || []).filter((g) => g && g !== mainImg);
      setGalleryImages(extras);

      setSellingPrice(activeProduct.sellingPrice || 0);
      setCostPrice(activeProduct.costPrice || 0);
      setComparePrice(activeProduct.comparePrice || 0);
      setStock(activeProduct.stock || 0);
      setMinStockThreshold(activeProduct.minStockThreshold || 5);
      setAllowBackorder(Boolean(activeProduct.allowBackorder));
      setCustomAttributesValues(activeProduct.dynamicAttributes || {});

      if (activeProduct.variants && activeProduct.variants.length > 0) {
        setHasVariants(true);
        setGeneratedVariants(activeProduct.variants);
        setShowAdvanced(true);
      } else {
        setHasVariants(false);
        setGeneratedVariants([]);
        setShowAdvanced(false);
      }

      setIsFeatured(activeProduct.featured ?? false);
      setIsBestseller(activeProduct.bestseller ?? false);
      setIsNewItem(activeProduct.isNew ?? true);
      setShowOnHome(activeProduct.showOnHome ?? true);
    } else {
      const startStore = initialStoreId || 'perfume';
      setStoreId(startStore);
      setNameAr('');
      setSubCategory('');
      setBrand('عالم الباشا');
      setShortDesc('');
      setDescription('');
      setSku(generateUniqueSku());
      setBarcode(generateUniqueBarcode());
      setUnit(STORE_SPECIALTY_META[startStore].defaultUnit);
      setStatus('active');
      setMainImage(STORE_SPECIALTY_META[startStore].defaultImage);
      setGalleryImages([]);
      setSellingPrice(15000);
      setCostPrice(10000);
      setComparePrice(0);
      setStock(20);
      setMinStockThreshold(5);
      setAllowBackorder(false);
      setCustomAttributesValues({});
      setHasVariants(false);
      setVariantGroups([{ id: 'vg-1', name: 'الخيار', values: [] }]);
      setGeneratedVariants([]);
      setShowAdvanced(false);
      setIsFeatured(false);
      setIsBestseller(false);
      setIsNewItem(true);
      setShowOnHome(true);
    }
    setErrors({});
  }, [activeProduct, isOpen, initialStoreId]);

  if (!isOpen) return null;

  const handleSelectStore = (nextStore: StoreId) => {
    setStoreId(nextStore);
    if (!activeProduct) {
      setUnit(STORE_SPECIALTY_META[nextStore].defaultUnit);
      if (!mainImage || Object.values(STORE_SPECIALTY_META).some((m) => m.defaultImage === mainImage)) {
        setMainImage(STORE_SPECIALTY_META[nextStore].defaultImage);
      }
      setCustomAttributesValues({});
    }
  };

  const handleMainImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingMain(true);
    try {
      const uploaded = await uploadMediaFile(file, 'products');
      setMainImage(uploaded.url);
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.images;
        return copy;
      });
      showToast({ type: 'success', title: 'تم رفع الصورة الرئيسية وضغطها بنجاح' });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'تعذر رفع الصورة الرئيسية',
        message: err?.message || 'حاول اختيار صورة أخرى',
      });
    } finally {
      setIsUploadingMain(false);
      if (mainFileInputRef.current) mainFileInputRef.current.value = '';
      if (mainCameraInputRef.current) mainCameraInputRef.current.value = '';
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploadingGallery(true);
    try {
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const uploaded = await uploadMediaFile(files[i], 'products');
        urls.push(uploaded.url);
      }
      setGalleryImages((prev) => [...prev, ...urls]);
      showToast({ type: 'success', title: `تمت إضافة ${urls.length} صورة إلى المعرض` });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'فشل رفع صور المعرض',
        message: err?.message || 'حاول مرة أخرى',
      });
    } finally {
      setIsUploadingGallery(false);
      if (galleryFileInputRef.current) galleryFileInputRef.current.value = '';
    }
  };

  // Variants helpers
  const addVariantGroup = () => {
    if (!newGroupName.trim()) return;
    setVariantGroups([...variantGroups, { id: generateUniqueId('vg'), name: newGroupName.trim(), values: [] }]);
    setNewGroupName('');
  };

  const addValueToGroup = (groupId: string) => {
    const val = (newGroupValueInputs[groupId] || '').trim();
    if (!val) return;
    setVariantGroups(
      variantGroups.map((g) => (g.id === groupId && !g.values.includes(val) ? { ...g, values: [...g.values, val] } : g))
    );
    setNewGroupValueInputs({ ...newGroupValueInputs, [groupId]: '' });
  };

  const generateVariantCombinations = () => {
    const validGroups = variantGroups.filter((g) => g.values.length > 0);
    if (validGroups.length === 0) {
      showToast({ type: 'warning', title: 'أضف خياراً واحداً على الأقل لتوليد الجدول' });
      return;
    }
    const cartesian = (arrays: string[][]): string[][] =>
      arrays.reduce((acc, curr) => acc.flatMap((d) => curr.map((e) => [...d, e])), [[]] as string[][]);
    const combinations = cartesian(validGroups.map((g) => g.values));
    const baseSku = sku.trim() || 'BSH';
    const now = Date.now();
    const variants: ProductVariant[] = combinations.map((combo, idx) => {
      const attributesRecord: Record<string, string> = {};
      combo.forEach((val, i) => {
        attributesRecord[validGroups[i].name] = val;
      });
      return {
        id: generateUniqueId('var'),
        productId: activeProduct ? activeProduct.id : '',
        title: combo.join(' / '),
        sku: `${baseSku}-V${idx + 1}`,
        barcode: `629${(now + idx).toString().slice(-9)}`,
        price: sellingPrice,
        costPrice,
        stock: Math.round(stock / Math.max(1, combinations.length)) || 10,
        attributes: attributesRecord,
        image: mainImage || '',
      };
    });
    setGeneratedVariants(variants);
    showToast({ type: 'success', title: `تم توليد ${variants.length} خيار بنجاح` });
  };

  const handleAddNewCustomAttribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAttrName.trim()) return;
    const key = `attr_${Date.now()}`;
    const opts = newAttrOptions ? newAttrOptions.split(/[,،]/).map((s) => s.trim()).filter(Boolean) : undefined;
    const created = StorageService.addCustomAttributeDefinition({
      storeId,
      nameAr: newAttrName.trim(),
      key,
      type: newAttrType,
      options: opts,
    });
    setAttributeDefinitions([...attributeDefinitions, created]);
    setNewAttrName('');
    setNewAttrOptions('');
    setNewAttrModalOpen(false);
    showToast({ type: 'success', title: `تمت إضافة الحقل: ${created.nameAr}` });
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();

    if (isStockOnlyMode && activeProduct) {
      const diff = Number(stock) - (activeProduct.stock || 0);
      if (diff === 0) {
        onClose();
        return;
      }
      setIsSaving(true);
      try {
        const updated = StorageService.adjustProductStock(
          activeProduct.id,
          diff,
          'adjustment',
          'تعديل مخزون من مسؤول المستودع',
          currentUser.name
        );
        onProductSaved(updated);
        onClose();
      } catch (err: any) {
        showToast({ type: 'error', title: 'فشل تحديث المخزون', message: err.message });
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (activeProduct && !can('products.edit')) {
      showToast({ type: 'error', title: 'غير مصرح لك بتعديل المنتجات' });
      return;
    }
    if (!activeProduct && !can('products.create')) {
      showToast({ type: 'error', title: 'غير مصرح لك بإضافة منتجات' });
      return;
    }

    const newErrors: Record<string, string> = {};
    if (!nameAr.trim()) newErrors.nameAr = 'اسم المنتج بالعربي مطلوب';
    if (!sku.trim()) newErrors.sku = 'رقم المنتج (SKU) مطلوب';
    if (!barcode.trim()) newErrors.barcode = 'الباركود مطلوب';
    if (sellingPrice < 0) newErrors.sellingPrice = 'سعر البيع يجب أن يكون 0 أو أكثر';
    if (!mainImage.trim()) newErrors.images = 'يرجى رفع صورة المنتج الرئيسية';

    const validation = StorageService.checkSkuBarcodeUnique(
      sku,
      barcode,
      activeProduct?.id,
      hasVariants ? generatedVariants : undefined
    );
    if (!validation.unique) {
      if (validation.errorField === 'sku') newErrors.sku = `رقم المنتج مستخدم في: ${validation.conflictItem}`;
      if (validation.errorField === 'barcode') newErrors.barcode = `الباركود مستخدم في: ${validation.conflictItem}`;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      showToast({ type: 'error', title: 'يرجى استكمال الحقول المطلوبة', message: Object.values(newErrors)[0] });
      return;
    }

    setIsSaving(true);
    try {
      const productId = activeProduct ? activeProduct.id : generateUniqueId('prod');
      const totalStock =
        hasVariants && generatedVariants.length > 0
          ? generatedVariants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
          : Number(stock);

      const finalGallery = [mainImage.trim(), ...galleryImages.filter((g) => g && g !== mainImage.trim())];

      const preparedProduct: Product = {
        id: productId,
        nameAr: nameAr.trim(),
        nameEn: activeProduct?.nameEn,
        shortDescription: shortDesc.trim() || nameAr.trim(),
        description: description.trim() || shortDesc.trim() || `${nameAr.trim()} - متوفر لدى عالم الباشا.`,
        mainImage: mainImage.trim(),
        gallery: finalGallery,
        storeId,
        categoryId: categoryId || categories[0]?.id || `cat-${storeId}-1`,
        subCategoryId: subCategory.trim() || undefined,
        brand: brand.trim() || 'عالم الباشا',
        sku: sku.trim(),
        barcode: barcode.trim(),
        sellingPrice: Number(sellingPrice),
        costPrice: Number(costPrice),
        comparePrice: comparePrice > 0 ? Number(comparePrice) : undefined,
        stock: totalStock,
        minStockThreshold: Number(minStockThreshold),
        allowBackorder,
        storageLocation: activeProduct?.storageLocation || 'المستودع الرئيسي - عدن خور مكسر',
        unit: unit.trim() || 'حبة',
        status,
        featured: isFeatured,
        bestseller: isBestseller,
        isNew: isNewItem,
        showOnHome,
        availableForOrder: activeProduct?.availableForOrder ?? true,
        showPrice: activeProduct?.showPrice ?? true,
        showAddToCart: activeProduct?.showAddToCart ?? true,
        sortOrder: activeProduct?.sortOrder ?? 1,
        tags: activeProduct?.tags || [stores.find((s) => s.id === storeId)?.nameAr || 'عالم الباشا'],
        variants:
          hasVariants && generatedVariants.length > 0
            ? generatedVariants.map((v) => ({ ...v, productId }))
            : undefined,
        dynamicAttributes: customAttributesValues,
        seo: activeProduct?.seo || {
          slug: nameAr.trim().toLowerCase().replace(/\s+/g, '-'),
          metaTitle: `${nameAr.trim()} | عالم الباشا`,
          metaDescription: shortDesc.trim() || nameAr.trim(),
        },
      };

      const saved = StorageService.saveProduct(preparedProduct, currentUser.name);
      onProductSaved(saved);
      onClose();
    } catch (err: any) {
      showToast({ type: 'error', title: 'حدث خطأ أثناء الحفظ', message: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const activeStoreObj = stores.find((s) => s.id === storeId);
  const storeSpecialty = STORE_SPECIALTY_META[storeId];
  const storeTheme = getStoreTheme(storeId);

  const getStoreIcon = (id: StoreId) => {
    switch (id) {
      case 'shisha':
        return <Flame className="w-4 h-4" />;
      case 'vape':
        return <Zap className="w-4 h-4" />;
      case 'perfume':
        return <Sparkles className="w-4 h-4" />;
      case 'boutique':
        return <Gift className="w-4 h-4" />;
      case 'pets':
        return <Heart className="w-4 h-4" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4 backdrop-blur-md">
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl text-xs overflow-hidden text-right">
        {/* Top Modal Header */}
        <div className="p-4 sm:px-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${storeTheme.iconBox}`}>
              {getStoreIcon(storeId)}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                {activeProduct ? `تعديل منتج — ${activeStoreObj?.nameAr}` : 'إضافة منتج جديد (نموذج مبسط في شاشة واحدة)'}
              </h3>
              <p className="text-[11px] text-zinc-400">
                اختر المتجر أولاً وستظهر لك جميع الحقول المخصصة له في مكان واحد
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single-Scroll Form Body */}
        <form onSubmit={handleSaveProduct} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* STEP 1: SELECT ONE OF THE 5 STORES */}
          {!isStockOnlyMode && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-white">
                  1. اختر المتجر المستهدف لإظهار حقوله المخصصة:
                </label>
                <span className="text-[11px] font-bold text-pink-400">المحدد: {activeStoreObj?.nameAr}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {stores.map((s) => {
                  const selected = storeId === s.id;
                  const t = getStoreTheme(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectStore(s.id)}
                      className={`p-3 rounded-2xl border text-right transition flex flex-col gap-1.5 ${
                        selected
                          ? `${t.activeNavCard} ring-2 ring-offset-0`
                          : `bg-zinc-900 border-zinc-800 text-zinc-300 ${t.borderHover}`
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`w-7 h-7 rounded-xl border flex items-center justify-center ${t.iconBox}`}>
                          {getStoreIcon(s.id)}
                        </span>
                        {selected && <Check className="w-4 h-4 text-white" />}
                      </div>
                      <span className="font-black text-xs text-white leading-tight">{s.nameAr}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {isStockOnlyMode ? (
            /* Stock-only simplified mode for warehouse role */
            <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <p className="text-sm font-black text-white">{nameAr}</p>
              <div>
                <label className="block text-zinc-300 font-bold mb-1.5">الكمية الحالية في المخزون *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={stock}
                  onChange={(e) => setStock(parseInt(e.target.value) || 0)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-3 text-emerald-400 font-mono text-lg font-black"
                />
              </div>
            </div>
          ) : (
            <>
              {/* STEP 2: BASIC PRODUCT DETAILS (ARABIC ONLY + CATEGORY + SUBCATEGORY + CODES) */}
              <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                  <h4 className="text-sm font-black text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-pink-400" />
                    <span>2. بيانات المنتج والتصنيف والباركود</span>
                  </h4>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-1 text-[11px] font-bold text-white"
                  >
                    <option value="active">نشط بالمتجر</option>
                    <option value="draft">مسودة مخفية</option>
                    <option value="archived">مؤرشف</option>
                  </select>
                </div>

                {/* Product Arabic Name Only */}
                <div>
                  <label className="block text-zinc-200 font-bold mb-1">
                    اسم المنتج (بالعربي) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nameAr}
                    onChange={(e) => {
                      setNameAr(e.target.value);
                      if (errors.nameAr) {
                        setErrors((prev) => {
                          const c = { ...prev };
                          delete c.nameAr;
                          return c;
                        });
                      }
                    }}
                    placeholder={`اكتب اسم المنتج في قسم ${activeStoreObj?.nameAr || 'المتجر'}...`}
                    className={`w-full bg-zinc-950 border rounded-xl px-3.5 py-2.5 text-white font-bold text-sm focus:outline-none ${
                      errors.nameAr ? 'border-rose-500' : 'border-zinc-700 focus:border-pink-500'
                    }`}
                  />
                  {errors.nameAr && <p className="text-[11px] text-rose-400 mt-1">{errors.nameAr}</p>}
                </div>

                {/* Category, Sub-category & Brand */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">التصنيف الرئيسي *</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2.5 text-white font-semibold"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">التصنيف الفرعي</label>
                    <input
                      type="text"
                      list={`subcat-suggestions-${storeId}`}
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      placeholder={storeSpecialty.subCategorySuggestions[0]}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2.5 text-white"
                    />
                    <datalist id={`subcat-suggestions-${storeId}`}>
                      {storeSpecialty.subCategorySuggestions.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">العلامة التجارية / الماركة</label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="عالم الباشا"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2.5 text-white"
                    />
                  </div>
                </div>

                {/* Barcode & SKU (Product Number) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-zinc-300 font-bold">رقم المنتج (SKU) *</label>
                      <button
                        type="button"
                        onClick={() => setSku(generateUniqueSku())}
                        className="text-[11px] text-pink-400 hover:text-pink-300 font-bold flex items-center gap-1"
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>توليد تلقائي</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                    {sku.trim() && !checkSkuUniquenessLive(sku).unique ? (
                      <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span>مستخدم في: {checkSkuUniquenessLive(sku).conflictItem}</span>
                      </p>
                    ) : (
                      <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>رقم المنتج فريد</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-zinc-300 font-bold">الباركود (للكاشير POS) *</label>
                      <button
                        type="button"
                        onClick={() => setBarcode(generateUniqueBarcode())}
                        className="text-[11px] text-pink-400 hover:text-pink-300 font-bold flex items-center gap-1"
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>توليد تلقائي</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                    {barcode.trim() && !checkBarcodeUniquenessLive(barcode).unique ? (
                      <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span>مستخدم في: {checkBarcodeUniquenessLive(barcode).conflictItem}</span>
                      </p>
                    ) : (
                      <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>جاهز لقارئ الباركود</span>
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* STEP 3: PRICING & STOCK */}
              <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                <h4 className="text-sm font-black text-white flex items-center gap-2 border-b border-zinc-800 pb-2.5">
                  <DollarSign className="w-4 h-4 text-pink-400" />
                  <span>3. التسعير والمخزون ({currencySymbol} — عملة الحفظ الأساسية)</span>
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">سعر البيع *</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      required
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(parseFloat(e.target.value) || 0)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-mono font-black text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">سعر التكلفة</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={costPrice}
                      onChange={(e) => setCostPrice(parseFloat(e.target.value) || 0)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-zinc-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">سعر قبل الخصم</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={comparePrice}
                      onChange={(e) => setComparePrice(parseFloat(e.target.value) || 0)}
                      placeholder="اختياري"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-zinc-400 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">الكمية المتوفرة *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      disabled={hasVariants}
                      value={stock}
                      onChange={(e) => setStock(parseInt(e.target.value) || 0)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-emerald-400 font-mono font-bold disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">وحدة البيع</label>
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                    >
                      <option value="حبة">حبة</option>
                      <option value="تولة">تولة</option>
                      <option value="ربع تولة">ربع تولة</option>
                      <option value="طقم">طقم</option>
                      <option value="باكيت">باكيت</option>
                      <option value="كرتون">كرتون</option>
                      <option value="كيلوجرام">كيلوجرام</option>
                    </select>
                  </div>
                </div>

                {/* SAR Reference & Backorder Control */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowBackorder}
                      onChange={(e) => setAllowBackorder(e.target.checked)}
                      className="w-4 h-4 rounded accent-pink-600"
                    />
                    <span className="text-xs font-bold text-zinc-200">
                      متوفر حسب الطلب حتى عند صفر مخزون (للمنتجات غير المجرودة أو التحضير اليدوي)
                    </span>
                  </label>
                  <span className="text-[11px] text-zinc-400">
                    {sellingPrice > 0
                      ? `المعادل التقريبي بالريال السعودي: ${(Math.round((sellingPrice / (settings.exchangeRates?.SAR || 430)) * 100) / 100).toLocaleString('ar-SA')} ر.س`
                      : 'عند وضع السعر 0 سيظهر للعميل زر «اسأل عن السعر عبر واتساب»'}
                  </span>
                </div>
              </section>

              {/* STEP 4: QUICK & DETAILED DESCRIPTIONS */}
              <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <h4 className="text-sm font-black text-white border-b border-zinc-800 pb-2.5">
                  4. الوصف السريع والوصف التفصيلي
                </h4>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">
                    الوصف السريع (يظهر مختصراً تحت اسم المنتج):
                  </label>
                  <input
                    type="text"
                    value={shortDesc}
                    onChange={(e) => setShortDesc(e.target.value)}
                    placeholder="سطر سريع يصف أبرز ميزة للمنتج..."
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">الوصف التفصيلي:</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اكتب كافة التفاصيل والمكونات وطريقة الاستخدام أو التنسيق..."
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-3.5 text-white leading-relaxed"
                  />
                </div>
              </section>

              {/* STEP 5: SPECIALIZED CUSTOM ATTRIBUTES FOR SELECTED STORE */}
              <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-pink-400" />
                      <span>5. {storeSpecialty.customSectionTitle}</span>
                    </h4>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{storeSpecialty.customSectionHint}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setNewAttrModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-pink-400 border border-zinc-700 text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة حقل مخصص</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {attributeDefinitions.map((def) => {
                    const currentVal = customAttributesValues[def.key] ?? '';
                    return (
                      <div key={def.id} className="space-y-1">
                        <label className="block text-zinc-300 font-bold text-xs">{def.nameAr}</label>
                        {def.type === 'select' && def.options ? (
                          <select
                            value={currentVal}
                            onChange={(e) =>
                              setCustomAttributesValues({ ...customAttributesValues, [def.key]: e.target.value })
                            }
                            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                          >
                            <option value="">-- اختر --</option>
                            {def.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : def.type === 'number' ? (
                          <input
                            type="number"
                            value={currentVal}
                            onChange={(e) =>
                              setCustomAttributesValues({
                                ...customAttributesValues,
                                [def.key]: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                          />
                        ) : (
                          <input
                            type="text"
                            value={currentVal}
                            onChange={(e) =>
                              setCustomAttributesValues({ ...customAttributesValues, [def.key]: e.target.value })
                            }
                            placeholder={`أدخل ${def.nameAr}...`}
                            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* STEP 6: MAIN PRODUCT IMAGE + EXTRA GALLERY WITH IMAGE DIMENSIONS */}
              <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-pink-400" />
                      <span>6. صورة المنتج الرئيسية ومعرض الصور الإضافية</span>
                    </h4>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-pink-500/10 border border-pink-500/30 text-pink-300 text-[11px] font-bold">
                    <Ruler className="w-3.5 h-3.5 shrink-0" />
                    <span>المقاس المطلوب للتصميم: 1000 × 1000 بكسل (1:1)</span>
                  </div>
                </div>

                {errors.images && (
                  <p className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-2.5">
                    {errors.images}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Main Product Image */}
                  <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-white text-xs">الصورة الرئيسية للمنتج *</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => mainCameraInputRef.current?.click()}
                          disabled={isUploadingMain}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-bold flex items-center gap-1"
                        >
                          <Camera className="w-3.5 h-3.5 text-pink-400" />
                          <span>كاميرا</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => mainFileInputRef.current?.click()}
                          disabled={isUploadingMain}
                          className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-[11px] font-extrabold flex items-center gap-1"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isUploadingMain ? 'جاري الرفع...' : 'رفع الرئيسية'}</span>
                        </button>
                      </div>
                      <input
                        ref={mainFileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleMainImageUpload}
                      />
                      <input
                        ref={mainCameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={handleMainImageUpload}
                      />
                    </div>

                    <div className="aspect-square max-h-52 mx-auto rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                      {mainImage ? (
                        <img src={mainImage} alt={nameAr || 'الصورة الرئيسية'} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-zinc-500 text-xs">لم يتم رفع صورة رئيسية</span>
                      )}
                    </div>
                  </div>

                  {/* Additional Gallery Images */}
                  <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-white text-xs">
                          معرض الصور الإضافية ({galleryImages.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => galleryFileInputRef.current?.click()}
                          disabled={isUploadingGallery}
                          className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-pink-600 text-zinc-200 hover:text-white border border-zinc-700 text-[11px] font-bold flex items-center gap-1 transition"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isUploadingGallery ? 'جاري الرفع...' : 'رفع صور إضافية'}</span>
                        </button>
                        <input
                          ref={galleryFileInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleGalleryUpload}
                        />
                      </div>

                      {galleryImages.length === 0 ? (
                        <div
                          onClick={() => galleryFileInputRef.current?.click()}
                          className="h-40 rounded-2xl border border-dashed border-zinc-700 hover:border-pink-500/60 flex flex-col items-center justify-center text-zinc-500 cursor-pointer transition gap-2 p-4 text-center"
                        >
                          <ImageIcon className="w-7 h-7 text-zinc-600" />
                          <span className="text-[11px]">
                            اضغط هنا لرفع زوايا وصور إضافية للمنتج (اختياري)
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 max-h-52 overflow-y-auto">
                          {galleryImages.map((imgUrl, idx) => (
                            <div
                              key={idx}
                              className="relative aspect-square rounded-xl overflow-hidden border border-zinc-800 group bg-zinc-900"
                            >
                              <img src={imgUrl} alt={`إضافية ${idx + 1}`} className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                                className="absolute top-1 left-1 p-1 rounded-md bg-rose-600 text-white opacity-90 hover:opacity-100"
                                title="حذف من المعرض"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <p className="text-[10px] text-zinc-500">
                      مقاس كل صورة بالمعرض: 1000 × 1000 بكسل · يمكنك تحديد عدة صور دفعة واحدة.
                    </p>
                  </div>
                </div>
              </section>

              {/* COLLAPSIBLE OPTIONAL ADVANCED SECTION (VARIANTS + VISIBILITY FLAGS) */}
              <section className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="w-full p-4 flex items-center justify-between text-right hover:bg-zinc-800/40 transition"
                >
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-pink-400" />
                    <span className="text-xs font-black text-white">
                      خيارات إضافية اختيارية (الأحجام والألوان المتعددة، وشارات الظهور بالرئيسية)
                    </span>
                  </div>
                  {showAdvanced ? (
                    <ChevronUp className="w-4 h-4 text-zinc-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-zinc-400" />
                  )}
                </button>

                {showAdvanced && (
                  <div className="p-4 pt-2 border-t border-zinc-800 space-y-4">
                    {/* Display Badges */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        { label: 'منتج مميز', val: isFeatured, set: setIsFeatured },
                        { label: 'الأكثر مبيعاً', val: isBestseller, set: setIsBestseller },
                        { label: 'وصل حديثاً', val: isNewItem, set: setIsNewItem },
                        { label: 'يظهر بالرئيسية', val: showOnHome, set: setShowOnHome },
                      ].map((flag) => (
                        <label
                          key={flag.label}
                          className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center gap-2 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={flag.val}
                            onChange={(e) => flag.set(e.target.checked)}
                            className="accent-pink-500 w-4 h-4"
                          />
                          <span className="text-xs font-bold text-zinc-200">{flag.label}</span>
                        </label>
                      ))}
                    </div>

                    {/* Multi-Variants Switch */}
                    <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">
                          تفعيل الأحجام / الألوان / النكهات المتعددة ({generatedVariants.length})
                        </span>
                        <input
                          type="checkbox"
                          checked={hasVariants}
                          onChange={(e) => setHasVariants(e.target.checked)}
                          className="accent-pink-500 w-4 h-4"
                        />
                      </div>

                      {hasVariants && (
                        <div className="space-y-3 pt-2 border-t border-zinc-800">
                          {variantGroups.map((group) => (
                            <div key={group.id} className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-pink-400">{group.name}</span>
                              </div>
                              <div className="flex flex-wrap gap-1.5 items-center">
                                {group.values.map((val) => (
                                  <span
                                    key={val}
                                    className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 text-xs flex items-center gap-1"
                                  >
                                    <span>{val}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setVariantGroups(
                                          variantGroups.map((g) =>
                                            g.id === group.id ? { ...g, values: g.values.filter((v) => v !== val) } : g
                                          )
                                        )
                                      }
                                      className="text-zinc-400 hover:text-rose-400"
                                    >
                                      ×
                                    </button>
                                  </span>
                                ))}
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    placeholder={storeSpecialty.variantPlaceholder}
                                    value={newGroupValueInputs[group.id] || ''}
                                    onChange={(e) =>
                                      setNewGroupValueInputs({ ...newGroupValueInputs, [group.id]: e.target.value })
                                    }
                                    className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => addValueToGroup(group.id)}
                                    className="px-2.5 py-1 rounded-lg bg-zinc-800 text-pink-400 font-bold"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}

                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={newGroupName}
                              onChange={(e) => setNewGroupName(e.target.value)}
                              placeholder="أضف مجموعة خيارات (مثل: اللون أو السعة)"
                              className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-white"
                            />
                            <button
                              type="button"
                              onClick={addVariantGroup}
                              className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 font-bold"
                            >
                              + مجموعة
                            </button>
                            <button
                              type="button"
                              onClick={generateVariantCombinations}
                              className="px-3 py-1.5 rounded-lg bg-pink-600 text-white font-bold"
                            >
                              توليد الخيارات
                            </button>
                          </div>

                          {generatedVariants.length > 0 && (
                            <div className="overflow-x-auto rounded-lg border border-zinc-800">
                              <table className="w-full text-right text-xs">
                                <thead className="bg-zinc-900 text-zinc-400">
                                  <tr>
                                    <th className="p-2">الخيار</th>
                                    <th className="p-2">السعر</th>
                                    <th className="p-2">المخزون</th>
                                    <th className="p-2">الباركود</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800">
                                  {generatedVariants.map((v, i) => (
                                    <tr key={v.id}>
                                      <td className="p-2 font-bold text-white">{v.title}</td>
                                      <td className="p-2">
                                        <input
                                          type="number"
                                          value={v.price}
                                          onChange={(e) => {
                                            const copy = [...generatedVariants];
                                            copy[i].price = parseFloat(e.target.value) || 0;
                                            setGeneratedVariants(copy);
                                          }}
                                          className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 w-20 text-pink-400 font-mono"
                                        />
                                      </td>
                                      <td className="p-2">
                                        <input
                                          type="number"
                                          value={v.stock}
                                          onChange={(e) => {
                                            const copy = [...generatedVariants];
                                            copy[i].stock = parseInt(e.target.value) || 0;
                                            setGeneratedVariants(copy);
                                          }}
                                          className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 w-16 text-emerald-400 font-mono"
                                        />
                                      </td>
                                      <td className="p-2 font-mono text-zinc-400">{v.barcode}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {/* Modal Sticky Save Footer */}
          <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold transition"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-black flex items-center gap-2 shadow-lg transition disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? 'جاري الحفظ...' : activeProduct ? 'حفظ التعديلات' : 'حفظ ونشر المنتج'}</span>
            </button>
          </div>
        </form>

        {/* Sub-Modal: Add Custom Attribute */}
        {newAttrModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleAddNewCustomAttribute}
              className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-5 shadow-2xl space-y-4 text-xs"
            >
              <h4 className="text-sm font-black text-white">إضافة حقل مخصص جديد لـ ({activeStoreObj?.nameAr})</h4>
              <div>
                <label className="block text-zinc-400 mb-1">اسم الحقل *</label>
                <input
                  type="text"
                  required
                  value={newAttrName}
                  onChange={(e) => setNewAttrName(e.target.value)}
                  placeholder="مثال: نوع الزهور، درجة الحلاوة، بلد الصنع..."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">نوع الإدخال</label>
                <select
                  value={newAttrType}
                  onChange={(e) => setNewAttrType(e.target.value as any)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="text">نص حر</option>
                  <option value="number">رقم</option>
                  <option value="select">قائمة خيارات محددة</option>
                </select>
              </div>
              {newAttrType === 'select' && (
                <div>
                  <label className="block text-zinc-400 mb-1">الخيارات (مفصولة بفاصلة)</label>
                  <input
                    type="text"
                    value={newAttrOptions}
                    onChange={(e) => setNewAttrOptions(e.target.value)}
                    placeholder="خيار 1, خيار 2, خيار 3"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewAttrModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 font-bold"
                >
                  إلغاء
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-pink-600 text-white font-bold">
                  إضافة الحقل
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
