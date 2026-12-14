/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Professional Product Management Modal (Add & Edit)
 * Commercial-grade with Camera/File upload, Multiple Gallery, Dynamic Variants generator,
 * Dynamic Custom Attribute Sets, SEO, and Collision-Safe Validation.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  Camera,
  Image as ImageIcon,
  Trash2,
  Star,
  Check,
  Plus,
  Sliders,
  Sparkles,
  Layers,
  ArrowRight,
  ArrowLeft,
  Info,
  DollarSign,
  Package,
  Barcode,
  Search,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Copy,
} from 'lucide-react';
import {
  Product,
  ProductVariant,
  StoreId,
  Store,
  Category,
  CustomAttributeDefinition,
} from '../../types';
import { StorageService } from '../../services/storage';
import { uploadMediaFile } from '../../services/mediaService';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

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
  name: string; // e.g. "الحجم" or "اللون"
  values: string[]; // e.g. ["50ml", "100ml"]
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  productToEdit,
  editingProduct,
  initialStoreId,
  onProductSaved,
}) => {
  // Support both prop conventions seamlessly
  const activeProduct = productToEdit || editingProduct || null;
  const { stores, currentUser, showToast, activeCurrency, settings } = useApp();
  const { can } = useAuth();
  const currencySymbol =
    activeCurrency === 'SAR'
      ? 'ر.س'
      : activeCurrency === 'USD'
      ? '$'
      : settings?.currency || 'ر.ي';
  const isStockOnlyMode = !!activeProduct && !can('products.edit') && can('products.stock');

  // Active Tab within modal for smooth organization
  const [activeTab, setActiveTab] = useState<'basic' | 'media' | 'pricing' | 'variants' | 'attributes' | 'storefront'>(
    isStockOnlyMode ? 'pricing' : 'basic'
  );

  // Categories list
  const [categories, setCategories] = useState<Category[]>([]);

  // Draft Product ID to prevent conflict with repeated saves
  const [draftProductId, setDraftProductId] = useState<string>('');

  // Guaranteed Unique SKU & Barcode Generator Helpers (checks both products & all variants)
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
      const randPart = Math.floor(100000 + Math.random() * 900000);
      candidate = `BSH-${randPart}`;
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
      const randPart = Math.floor(100000000 + Math.random() * 900000000);
      candidate = `628${randPart}`;
    } while (existingBarcodes.has(candidate.toLowerCase()));
    return candidate;
  };

  // Live Uniqueness Checkers for immediate user visual feedback
  const checkSkuUniquenessLive = (candidateSku: string): { unique: boolean; conflictItem?: string } => {
    const clean = candidateSku.trim().toLowerCase();
    if (!clean) return { unique: true };
    const products = StorageService.getProducts();
    const excludeId = activeProduct?.id;
    for (const p of products) {
      if (excludeId && p.id === excludeId) continue;
      if (p.sku && p.sku.toLowerCase().trim() === clean) {
        return { unique: false, conflictItem: p.nameAr };
      }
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
      if (p.barcode && p.barcode.toLowerCase().trim() === clean) {
        return { unique: false, conflictItem: p.nameAr };
      }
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

  // 1. Basic Info
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [description, setDescription] = useState('');
  const [storeId, setStoreId] = useState<StoreId>('perfume');
  const [categoryId, setCategoryId] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [brand, setBrand] = useState('عالم الباشا');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [unit, setUnit] = useState('حبة');
  const [status, setStatus] = useState<'active' | 'draft' | 'archived'>('active');

  // 2. Media / Images
  const [images, setImages] = useState<string[]>([]);
  const [mainImageIndex, setMainImageIndex] = useState<number>(0);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // 3. Pricing & Stock
  const [sellingPrice, setSellingPrice] = useState<number>(100);
  const [costPrice, setCostPrice] = useState<number>(50);
  const [comparePrice, setComparePrice] = useState<number>(0);
  const [stock, setStock] = useState<number>(20);
  const [minStockThreshold, setMinStockThreshold] = useState<number>(5);
  const [allowBackorder, setAllowBackorder] = useState<boolean>(false);
  const [storageLocation, setStorageLocation] = useState<string>('المستودع الرئيسي - عدن خور مكسر');

  // 4. Variants System
  const [hasVariants, setHasVariants] = useState<boolean>(false);
  const [variantGroups, setVariantGroups] = useState<VariantOptionGroup[]>([
    { id: 'vg-1', name: 'الحجم', values: ['50ml', '100ml'] },
  ]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupValueInputs, setNewGroupValueInputs] = useState<Record<string, string>>({});
  const [generatedVariants, setGeneratedVariants] = useState<ProductVariant[]>([]);

  // 5. Dynamic Custom Attributes
  const [attributeDefinitions, setAttributeDefinitions] = useState<CustomAttributeDefinition[]>([]);
  const [customAttributesValues, setCustomAttributesValues] = useState<Record<string, any>>({});
  const [newAttrModalOpen, setNewAttrModalOpen] = useState(false);
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrType, setNewAttrType] = useState<'text' | 'select' | 'number'>('text');
  const [newAttrOptions, setNewAttrOptions] = useState('');

  // 6. Storefront Presentation & SEO
  const [isFeatured, setIsFeatured] = useState<boolean>(false);
  const [isBestseller, setIsBestseller] = useState<boolean>(false);
  const [isNewItem, setIsNewItem] = useState<boolean>(true);
  const [showOnHome, setShowOnHome] = useState<boolean>(true);
  const [availableForOrder, setAvailableForOrder] = useState<boolean>(true);
  const [showPrice, setShowPrice] = useState<boolean>(true);
  const [showAddToCart, setShowAddToCart] = useState<boolean>(true);
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [tags, setTags] = useState<string[]>(['أصلي', 'فاخر']);
  const [tagInput, setTagInput] = useState('');
  const [slug, setSlug] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  // Field change handlers that immediately clear active errors
  const handleNameArChange = (val: string) => {
    setNameAr(val);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.nameAr;
      return copy;
    });
    if (!slug) setSlug(val.toLowerCase().replace(/\s+/g, '-'));
  };

  const handleSkuChange = (val: string) => {
    setSku(val);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.sku;
      return copy;
    });
  };

  const handleBarcodeChange = (val: string) => {
    setBarcode(val);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.barcode;
      return copy;
    });
  };

  const handleSellingPriceChange = (val: number) => {
    setSellingPrice(val);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.sellingPrice;
      return copy;
    });
  };

  const handleCostPriceChange = (val: number) => {
    setCostPrice(val);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.costPrice;
      return copy;
    });
  };

  const handleAutoGenerateSku = () => {
    const freshSku = generateUniqueSku();
    setSku(freshSku);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.sku;
      return copy;
    });
    showToast({ type: 'success', title: `تم توليد كود SKU فريد: ${freshSku}` });
  };

  const handleAutoGenerateBarcode = () => {
    const freshBarcode = generateUniqueBarcode();
    setBarcode(freshBarcode);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.barcode;
      return copy;
    });
    showToast({ type: 'success', title: `تم توليد باركود كاشير فريد: ${freshBarcode}` });
  };

  // Load Categories & Attributes when storeId changes
  useEffect(() => {
    const cats = StorageService.getCategories(storeId);
    setCategories(cats);
    if (!activeProduct && cats.length > 0) {
      setCategoryId(cats[0].id);
    }
    const defs = StorageService.getCustomAttributeDefinitions(storeId);
    setAttributeDefinitions(defs);
  }, [storeId, activeProduct]);

  // Reset or Populate Form when opening or changing activeProduct
  useEffect(() => {
    if (!isOpen) return;

    if (activeProduct) {
      setDraftProductId(activeProduct.id);
      setNameAr(activeProduct.nameAr || '');
      setNameEn(activeProduct.nameEn || '');
      setShortDesc(activeProduct.shortDescription || '');
      setDescription(activeProduct.description || '');
      setStoreId(activeProduct.storeId || initialStoreId || 'perfume');
      setCategoryId(activeProduct.categoryId || '');
      setSubCategory(activeProduct.subCategoryId || '');
      setBrand(activeProduct.brand || 'عالم الباشا');
      setSku(activeProduct.sku || '');
      setBarcode(activeProduct.barcode || '');
      setUnit(activeProduct.unit || 'حبة');
      setStatus(activeProduct.status || 'active');

      // Images
      const allImgs: string[] = [];
      if (activeProduct.mainImage) allImgs.push(activeProduct.mainImage);
      if (activeProduct.gallery) {
        activeProduct.gallery.forEach((g) => {
          if (!allImgs.includes(g)) allImgs.push(g);
        });
      }
      setImages(allImgs.length > 0 ? allImgs : ['/src/assets/images/store_perfume_oud_1790188162019.jpg']);
      setMainImageIndex(0);

      // Pricing & stock
      setSellingPrice(activeProduct.sellingPrice || 0);
      setCostPrice(activeProduct.costPrice || 0);
      setComparePrice(activeProduct.comparePrice || 0);
      setStock(activeProduct.stock || 0);
      setMinStockThreshold(activeProduct.minStockThreshold || 5);
      setAllowBackorder(activeProduct.allowBackorder || false);
      setStorageLocation(activeProduct.storageLocation || 'المستودع الرئيسي - عدن خور مكسر');

      // Variants
      if (activeProduct.variants && activeProduct.variants.length > 0) {
        setHasVariants(true);
        setGeneratedVariants(activeProduct.variants);
      } else {
        setHasVariants(false);
        setGeneratedVariants([]);
      }

      // Dynamic attributes
      setCustomAttributesValues(activeProduct.dynamicAttributes || {});

      // Presentation & SEO
      setIsFeatured(activeProduct.featured ?? false);
      setIsBestseller(activeProduct.bestseller ?? false);
      setIsNewItem(activeProduct.isNew ?? true);
      setShowOnHome(activeProduct.showOnHome ?? true);
      setAvailableForOrder(activeProduct.availableForOrder ?? true);
      setShowPrice(activeProduct.showPrice ?? true);
      setShowAddToCart(activeProduct.showAddToCart ?? true);
      setSortOrder(activeProduct.sortOrder ?? 1);
      setTags(activeProduct.tags || ['أصلي']);
      setSlug(activeProduct.seo?.slug || '');
      setMetaTitle(activeProduct.seo?.metaTitle || '');
      setMetaDescription(activeProduct.seo?.metaDescription || '');
    } else {
      // New Product Defaults
      const newId = `prod-${Date.now()}`;
      setDraftProductId(newId);
      setNameAr('');
      setNameEn('');
      setShortDesc('');
      setDescription('');
      setStoreId(initialStoreId || 'vape');
      setSubCategory('');
      setBrand('عالم الباشا');
      setSku(generateUniqueSku());
      setBarcode(generateUniqueBarcode());
      setUnit('حبة');
      setStatus('active');
      setImages(['/src/assets/images/store_vape_modern_1790188151910.jpg']);
      setMainImageIndex(0);
      setSellingPrice(15000);
      setCostPrice(10000);
      setComparePrice(0);
      setStock(20);
      setMinStockThreshold(5);
      setAllowBackorder(false);
      setStorageLocation('المستودع الرئيسي - عدن خور مكسر');
      setHasVariants(false);
      setVariantGroups([
        { id: 'vg-1', name: 'الحجم', values: ['50ml', '100ml'] },
      ]);
      setGeneratedVariants([]);
      setCustomAttributesValues({});
      setIsFeatured(false);
      setIsBestseller(false);
      setIsNewItem(true);
      setShowOnHome(true);
      setAvailableForOrder(true);
      setShowPrice(true);
      setShowAddToCart(true);
      setSortOrder(1);
      setTags(['أصلي', 'جديد']);
      setSlug('');
      setMetaTitle('');
      setMetaDescription('');
    }
    setErrors({});
    setActiveTab(isStockOnlyMode ? 'pricing' : 'basic');
  }, [activeProduct, isOpen, initialStoreId, isStockOnlyMode]);

  if (!isOpen) return null;

  // Auto-calculate discount percentage
  const discountPercent =
    comparePrice > sellingPrice && sellingPrice > 0
      ? Math.round(((comparePrice - sellingPrice) / comparePrice) * 100)
      : 0;

  // Handle Image Upload & Compression from Files or Camera
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsOptimizing(true);
    try {
      const newImagesList: string[] = [];
      let cloudUploads = 0;
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const uploaded = await uploadMediaFile(file, 'products');
        newImagesList.push(uploaded.url);
        if (uploaded.source === 'firebase_storage') cloudUploads++;
      }
      setImages((prev) => [...prev, ...newImagesList]);
      showToast({
        type: 'success',
        title: `تم رفع وتحسين ${files.length} صورة بنجاح`,
        message: cloudUploads > 0 ? 'تم حفظ الصور في التخزين السحابي بصيغة WebP مضغوطة' : 'تم ضغط الصور بصيغة WebP وحفظها بكفاءة عالية',
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'فشل في رفع الصورة',
        message: err.message || 'حدث خطأ أثناء معالجة الصورة',
      });
    } finally {
      setIsOptimizing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const removeImage = (idxToRemove: number) => {
    if (images.length <= 1) {
      showToast({ type: 'warning', title: 'يجب الإبقاء على صورة واحدة للمنتج على الأقل' });
      return;
    }
    setImages((prev) => prev.filter((_, idx) => idx !== idxToRemove));
    if (mainImageIndex === idxToRemove) {
      setMainImageIndex(0);
    } else if (mainImageIndex > idxToRemove) {
      setMainImageIndex(mainImageIndex - 1);
    }
  };

  const moveImage = (index: number, direction: 'left' | 'right') => {
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    const updated = [...images];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;
    setImages(updated);
    if (mainImageIndex === index) setMainImageIndex(targetIndex);
    else if (mainImageIndex === targetIndex) setMainImageIndex(index);
  };

  // Add / Remove Variant Option Groups
  const addVariantGroup = () => {
    if (!newGroupName.trim()) return;
    const newGroup: VariantOptionGroup = {
      id: `vg-${Date.now()}`,
      name: newGroupName.trim(),
      values: [],
    };
    setVariantGroups([...variantGroups, newGroup]);
    setNewGroupName('');
  };

  const removeVariantGroup = (groupId: string) => {
    setVariantGroups(variantGroups.filter((g) => g.id !== groupId));
  };

  const addValueToGroup = (groupId: string) => {
    const val = (newGroupValueInputs[groupId] || '').trim();
    if (!val) return;
    setVariantGroups(
      variantGroups.map((g) => {
        if (g.id === groupId && !g.values.includes(val)) {
          return { ...g, values: [...g.values, val] };
        }
        return g;
      })
    );
    setNewGroupValueInputs({ ...newGroupValueInputs, [groupId]: '' });
  };

  const removeValueFromGroup = (groupId: string, valToRemove: string) => {
    setVariantGroups(
      variantGroups.map((g) => {
        if (g.id === groupId) {
          return { ...g, values: g.values.filter((v) => v !== valToRemove) };
        }
        return g;
      })
    );
  };

  // Generate Matrix Combinations from Variant Groups
  const generateVariantCombinations = () => {
    const validGroups = variantGroups.filter((g) => g.values.length > 0);
    if (validGroups.length === 0) {
      showToast({ type: 'warning', title: 'يرجى إضافة قيم لمجموعات الخيارات لتوليد التركيبات' });
      return;
    }

    const cartesian = (arrays: string[][]): string[][] => {
      return arrays.reduce(
        (acc, curr) => acc.flatMap((d) => curr.map((e) => [...d, e])),
        [[]] as string[][]
      );
    };

    const groupValues = validGroups.map((g) => g.values);
    const combinations = cartesian(groupValues);

    const baseSku = sku.trim() || 'BSH';
    const now = Date.now();

    const variants: ProductVariant[] = combinations.map((combo, idx) => {
      const attributesRecord: Record<string, string> = {};
      combo.forEach((val, i) => {
        attributesRecord[validGroups[i].name] = val;
      });

      const title = combo.join(' / ');
      const variantSku = `${baseSku}-V${idx + 1}`;
      const variantBarcode = `629${(now + idx).toString().slice(-9)}`;

      return {
        id: `var-${now}-${idx}`,
        productId: activeProduct ? activeProduct.id : '',
        title,
        sku: variantSku,
        barcode: variantBarcode,
        price: sellingPrice,
        costPrice: costPrice,
        stock: Math.round(stock / Math.max(1, combinations.length)) || 10,
        attributes: attributesRecord,
        image: images[0] || '',
      };
    });

    setGeneratedVariants(variants);
    showToast({
      type: 'success',
      title: `تم توليد ${variants.length} خيار بنجاح!`,
      message: 'يمكنك الآن تخصيص السعر، الباركود، والمخزون لكل خيار بشكل مستقل.',
    });
  };

  // Add Custom Attribute Definition Dynamically
  const handleAddNewCustomAttribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAttrName.trim()) return;

    const key = `attr_${Date.now()}`;
    const opts = newAttrOptions
      ? newAttrOptions.split(',').map((s) => s.trim()).filter(Boolean)
      : undefined;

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
    showToast({ type: 'success', title: `تمت إضافة خاصية جديدة: ${created.nameAr}` });
  };

  // Add / Remove Tags
  const handleAddTag = () => {
    if (!tagInput.trim()) return;
    if (!tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tToRemove: string) => {
    setTags(tags.filter((t) => t !== tToRemove));
  };

  // Main Submit & Validation Handler
  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();

    if (isStockOnlyMode && activeProduct) {
      const diff = Number(stock) - (activeProduct.stock || 0);
      if (diff === 0) {
        showToast({ type: 'info', title: 'لم يتم تغيير كمية المخزون' });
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
        showToast({
          type: 'success',
          title: 'تم تحديث كمية المخزون في Firestore بنجاح',
          message: `الرصيد الجديد: ${updated.stock} ${updated.unit}`,
        });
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
      showToast({ type: 'error', title: 'غير مصرح لك بتعديل بيانات أو أسعار المنتجات' });
      return;
    }

    if (!activeProduct && !can('products.create')) {
      showToast({ type: 'error', title: 'غير مصرح لك بإضافة منتجات جديدة إلى المتجر' });
      return;
    }

    const newErrors: Record<string, string> = {};

    if (!nameAr.trim()) newErrors.nameAr = 'اسم المنتج باللغة العربية مطلوب إلزاميًا';
    if (!sku.trim()) newErrors.sku = 'كود التخزين (SKU) مطلوب';
    if (!barcode.trim()) newErrors.barcode = 'رمز الباركود مطلوب لقارئ الكاشير';
    if (sellingPrice < 0) newErrors.sellingPrice = 'سعر البيع لا يمكن أن يكون بالسالب';
    if (costPrice < 0) newErrors.costPrice = 'سعر التكلفة لا يمكن أن يكون بالسالب';
    if (images.length === 0) newErrors.images = 'يجب توفير صورة واحدة على الأقل للمنتج';

    // Check SKU & Barcode Uniqueness against existing items (excluding the currently edited product)
    const validation = StorageService.checkSkuBarcodeUnique(
      sku,
      barcode,
      activeProduct?.id,
      hasVariants ? generatedVariants : undefined
    );

    if (!validation.unique) {
      if (validation.errorField === 'sku') {
        newErrors.sku = `كود SKU مستخدم بالفعل في صنف: ${validation.conflictItem}`;
      } else if (validation.errorField === 'barcode') {
        newErrors.barcode = `الباركود مستخدم بالفعل في صنف: ${validation.conflictItem}`;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      showToast({
        type: 'error',
        title: 'يرجى مراجعة الحقول المطلوبة',
        message: Object.values(newErrors)[0],
      });
      return;
    }

    setIsSaving(true);

    try {
      const finalMainImage = images[mainImageIndex] || images[0];
      const finalGallery = images;
      const productId = activeProduct ? activeProduct.id : `prod-${Date.now()}`;

      // Calculate total stock if variants exist
      const totalStock = hasVariants && generatedVariants.length > 0
        ? generatedVariants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
        : stock;

      const preparedProduct: Product = {
        id: productId,
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim() || undefined,
        shortDescription: shortDesc.trim() || nameAr.trim(),
        description: description.trim() || shortDesc.trim() || 'منتج أصلي معتمد من علامة عالم الباشا.',
        mainImage: finalMainImage,
        gallery: finalGallery,
        storeId,
        categoryId: categoryId || `cat-${storeId}-1`,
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
        storageLocation: storageLocation.trim() || undefined,
        unit: unit.trim() || 'حبة',
        status,
        featured: isFeatured,
        bestseller: isBestseller,
        isNew: isNewItem,
        showOnHome,
        availableForOrder,
        showPrice,
        showAddToCart,
        sortOrder: Number(sortOrder),
        tags,
        variants: hasVariants && generatedVariants.length > 0 ? generatedVariants.map(v => ({ ...v, productId })) : undefined,
        dynamicAttributes: customAttributesValues,
        seo: {
          slug: slug.trim() || nameAr.trim().toLowerCase().replace(/\s+/g, '-'),
          metaTitle: metaTitle.trim() || `${nameAr} | عالم الباشا`,
          metaDescription: metaDescription.trim() || shortDesc.trim() || description.trim().slice(0, 150),
        },
      };

      const saved = StorageService.saveProduct(preparedProduct, currentUser.name);

      showToast({
        type: 'success',
        title: activeProduct ? 'تم تحديث بيانات المنتج بنجاح!' : 'تم إنشاء المنتج وحفظه بنجاح!',
        message: `تم توثيق المخزون (${totalStock} ${unit}) وتفعيل المنتج في المتجر ونقاط البيع.`,
      });

      onProductSaved(saved);
      onClose();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'حدث خطأ أثناء حفظ المنتج',
        message: err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 sm:p-4 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl text-xs overflow-hidden my-auto animate-in fade-in duration-200">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/60 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-white">
                  {activeProduct ? 'تعديل بيانات المنتج التجاري' : 'إضافة منتج تجاري جديد'}
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  status === 'active' ? 'bg-emerald-500/20 text-emerald-400' :
                  status === 'draft' ? 'bg-pink-500/20 text-pink-400' : 'bg-zinc-800 text-zinc-400'
                }`}>
                  {status === 'active' ? 'نشط بالمتجر' : status === 'draft' ? 'مسودة' : 'مؤرشف'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                منظومة عالم الباشا الموحدة · دعم الخيارات (Variants) والمواصفات والصور والباركود
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 p-2 bg-zinc-900/80 border-b border-zinc-800 overflow-x-auto scrollbar-none">
          {[
            { id: 'basic', label: 'المعلومات الأساسية', icon: Info },
            { id: 'media', label: `الصور والمعرض (${images.length})`, icon: ImageIcon },
            { id: 'pricing', label: isStockOnlyMode ? 'كمية المخزون (فقط)' : 'الأسعار والمخزون', icon: DollarSign },
            { id: 'variants', label: `الخيارات (${hasVariants ? generatedVariants.length : 'معطل'})`, icon: Layers },
            { id: 'attributes', label: `المواصفات والخصائص (${attributeDefinitions.length})`, icon: Sliders },
            { id: 'storefront', label: 'العرض في المتجر & SEO', icon: Sparkles },
          ]
            .filter((t) => !isStockOnlyMode || t.id === 'pricing')
            .map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                  isActive
                    ? 'bg-pink-600 text-white shadow-md'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <form onSubmit={handleSaveProduct} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {isStockOnlyMode && (
            <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>وضع مسؤول المستودع: يمكنك تعديل كمية المخزون الحالية فقط. حقول الأسعار والتكلفة والبيانات التجارية مقفلة محلياً وفي قواعد Firestore.</span>
            </div>
          )}
          
          {/* TAB 1: BASIC INFORMATION */}
          {activeTab === 'basic' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1">
                    اسم المنتج باللغة العربية <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nameAr}
                    onChange={(e) => handleNameArChange(e.target.value)}
                    placeholder="مثال: دهن عود تراد الحطب المعتق - درجة أولى"
                    className={`w-full bg-zinc-900 border rounded-xl px-3.5 py-2.5 text-white font-semibold ${
                      errors.nameAr ? 'border-rose-500' : 'border-zinc-700 focus:border-pink-400'
                    }`}
                  />
                  {errors.nameAr && <p className="text-[10px] text-rose-500 mt-1">{errors.nameAr}</p>}
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">
                    اسم المنتج بالإنجليزية (اختياري):
                  </label>
                  <input
                    type="text"
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Aged Trat Oud Royal Selection"
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white placeholder:text-zinc-600 focus:border-pink-400"
                  />
                </div>
              </div>

              {/* Store & Category Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1">
                    المتجر / القسم التجاري <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={storeId}
                    onChange={(e) => {
                      const next = e.target.value as StoreId;
                      setStoreId(next);
                      const defaultStoreImages: Record<StoreId, string> = {
                        shisha: '/src/assets/images/store_shisha_luxury_1790188141619.jpg',
                        vape: '/src/assets/images/store_vape_modern_1790188151910.jpg',
                        perfume: '/src/assets/images/store_perfume_oud_1790188162019.jpg',
                        boutique: '/src/assets/images/store_boutique_gifts_1790188172111.jpg',
                        pets: '/src/assets/images/store_pets_luxury_1790188182688.jpg',
                      };
                      if (images.length === 0 || images[0].startsWith('/src/assets/images/')) {
                        setImages([defaultStoreImages[next]]);
                      }
                    }}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-white font-bold"
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>{s.nameAr}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">التصنيف الرئيسي:</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.nameAr}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">التصنيف الفرعي:</label>
                  <input
                    type="text"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    placeholder="مثال: فحم طبيعي، كويلات ميش، أطواق..."
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-white"
                  />
                </div>
              </div>

              {/* Brand, Unit & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1">العلامة التجارية / الماركة:</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="عالم الباشا"
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">وحدة البيع:</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-white"
                  >
                    <option value="حبة">حبة (Piece)</option>
                    <option value="تولة">تولة (Tola)</option>
                    <option value="ربع تولة">ربع تولة</option>
                    <option value="كرتون">كرتون (Box)</option>
                    <option value="طقم">طقم (Set)</option>
                    <option value="كيلوجرام">كيلوجرام (Kg)</option>
                    <option value="باكيت">باكيت (Pack)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">حالة المنتج التجارية:</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-white font-bold"
                  >
                    <option value="active">نشط ومعروض للبيع (Active)</option>
                    <option value="draft">مسودة غير منشورة (Draft)</option>
                    <option value="archived">مؤرشف / معطل مؤقتًا (Archived)</option>
                  </select>
                </div>
              </div>

              {/* Codes: SKU & Barcode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-zinc-300 font-bold">
                      كود التخزين (SKU) <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoGenerateSku}
                      className="text-[10px] text-pink-400 hover:text-pink-300 font-bold underline transition"
                    >
                      توليد كود فريد تلقائي
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => handleSkuChange(e.target.value)}
                    placeholder="مثال: BSH-PERF-001"
                    className={`w-full bg-zinc-900 border rounded-xl px-3 py-2 text-white font-mono ${
                      errors.sku
                        ? 'border-rose-500'
                        : sku.trim() && !checkSkuUniquenessLive(sku).unique
                        ? 'border-rose-500 focus:border-rose-500'
                        : sku.trim()
                        ? 'border-emerald-500 focus:border-emerald-400'
                        : 'border-zinc-700 focus:border-pink-400'
                    }`}
                  />
                  {/* Live Feedback */}
                  {errors.sku ? (
                    <p className="text-[10px] text-rose-500 mt-1 flex items-center gap-1 font-semibold">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>{errors.sku}</span>
                    </p>
                  ) : !sku.trim() ? (
                    <p className="text-[10px] text-zinc-500 mt-1">أدخل كود SKU أو اضغط توليد كود فريد</p>
                  ) : !checkSkuUniquenessLive(sku).unique ? (
                    <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1 font-bold">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>الكود مستخدم في: {checkSkuUniquenessLive(sku).conflictItem}</span>
                    </p>
                  ) : (
                    <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-bold">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>كود SKU متاح وصالح للاستخدام</span>
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-zinc-300 font-bold">
                      رمز الباركود الدولي (Barcode) <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoGenerateBarcode}
                      className="text-[10px] text-pink-400 hover:text-pink-300 font-bold underline transition"
                    >
                      توليد باركود فريد
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={barcode}
                    onChange={(e) => handleBarcodeChange(e.target.value)}
                    placeholder="مثال: 6281100234567"
                    className={`w-full bg-zinc-900 border rounded-xl px-3 py-2 text-white font-mono ${
                      errors.barcode
                        ? 'border-rose-500'
                        : barcode.trim() && !checkBarcodeUniquenessLive(barcode).unique
                        ? 'border-rose-500 focus:border-rose-500'
                        : barcode.trim()
                        ? 'border-emerald-500 focus:border-emerald-400'
                        : 'border-zinc-700 focus:border-pink-400'
                    }`}
                  />
                  {/* Live Feedback */}
                  {errors.barcode ? (
                    <p className="text-[10px] text-rose-500 mt-1 flex items-center gap-1 font-semibold">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>{errors.barcode}</span>
                    </p>
                  ) : !barcode.trim() ? (
                    <p className="text-[10px] text-zinc-500 mt-1">أدخل باركود الكاشير أو اضغط توليد باركود فريد</p>
                  ) : !checkBarcodeUniquenessLive(barcode).unique ? (
                    <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1 font-bold">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>الباركود مستخدم في: {checkBarcodeUniquenessLive(barcode).conflictItem}</span>
                    </p>
                  ) : (
                    <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-bold">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>الباركود فريد وجاهز لقارئ الكاشير (POS)</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Descriptions */}
              <div>
                <label className="block text-zinc-300 font-bold mb-1">وصف مختصر (يظهر في بطاقة المنتج وسلة التسوق):</label>
                <input
                  type="text"
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  placeholder="وصف سريع يبرز أهم خصائص المنتج..."
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-bold mb-1">وصف تفصيلي شامل وميزات المنتج:</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اشرح مواصفات المنتج وطرق الاستخدام ومحتويات العبوة..."
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-white placeholder:text-zinc-600 focus:border-pink-400"
                />
              </div>
            </div>
          )}

          {/* TAB 2: MEDIA & IMAGES */}
          {activeTab === 'media' && (
            <div className="space-y-6 animate-in fade-in">
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-pink-400" />
                      <span>إدارة ورفع صور المنتج</span>
                    </h4>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      ارفع صورًا حقيقية من هاتفك أو حاسوبك، سيتم ضغطها وتحسينها تلقائيًا لدقة فائقة وسرعة تحميل
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Camera upload button (Mobile friendly) */}
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      disabled={isOptimizing}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 font-bold transition"
                    >
                      <Camera className="w-4 h-4 text-pink-400" />
                      <span>الكاميرا</span>
                    </button>
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handleFileUpload}
                    />

                    {/* Standard file upload button */}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isOptimizing}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold shadow-lg transition"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{isOptimizing ? 'جاري الضغط...' : 'رفع صورة من الجهاز'}</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </div>
                </div>

                {errors.images && (
                  <p className="text-xs font-bold text-rose-500 bg-rose-500/10 p-2.5 rounded-xl border border-rose-500/20">
                    {errors.images}
                  </p>
                )}

                {/* Gallery Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
                  {images.map((img, idx) => {
                    const isMain = mainImageIndex === idx;
                    return (
                      <div
                        key={idx}
                        className={`relative rounded-2xl overflow-hidden border-2 transition group bg-zinc-950 aspect-square ${
                          isMain ? 'border-pink-500 ring-2 ring-pink-500/30 shadow-lg' : 'border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <img src={img} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
                        
                        {/* Overlay Controls */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex flex-col justify-between p-2">
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => setMainImageIndex(idx)}
                              className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                                isMain ? 'bg-pink-600 text-white' : 'bg-zinc-800 text-white hover:bg-pink-600 hover:text-white'
                              }`}
                              title="تعيين كصورة رئيسية"
                            >
                              <Star className="w-3.5 h-3.5 fill-current" />
                            </button>

                            <button
                              type="button"
                              onClick={() => removeImage(idx)}
                              className="p-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white"
                              title="حذف الصورة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Reorder Arrows */}
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveImage(idx, 'left')}
                              disabled={idx === 0}
                              className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 disabled:opacity-30"
                              title="تحريك لليمين"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-[10px] text-zinc-300 font-mono">#{idx + 1}</span>
                            <button
                              type="button"
                              onClick={() => moveImage(idx, 'right')}
                              disabled={idx === images.length - 1}
                              className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 disabled:opacity-30"
                              title="تحريك لليسار"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Main Image Badge */}
                        {isMain && (
                          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-pink-600 text-white font-black text-[9px] shadow">
                            الرئيسية
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Preset department catalog fallback photos */}
                <div className="pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] text-zinc-400 block mb-2 font-bold">
                    أو اختر من مكتبة النماذج الفاخرة المعتمدة للباشا:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'shisha', label: 'شيشة كريستال', url: '/src/assets/images/store_shisha_luxury_1790188141619.jpg' },
                      { id: 'vape', label: 'جهاز فيب مودرن', url: '/src/assets/images/store_vape_modern_1790188151910.jpg' },
                      { id: 'perfume', label: 'دهن عود ملكي', url: '/src/assets/images/store_perfume_oud_1790188162019.jpg' },
                      { id: 'boutique', label: 'تحفة بوتيك', url: '/src/assets/images/store_boutique_gifts_1790188172111.jpg' },
                      { id: 'pets', label: 'مستلزمات بيتس', url: '/src/assets/images/store_pets_luxury_1790188182688.jpg' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          if (!images.includes(p.url)) {
                            setImages([...images, p.url]);
                            showToast({ type: 'info', title: `تمت إضافة صورة ${p.label}` });
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] border border-zinc-700/60"
                      >
                        + {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRICING & INVENTORY */}
          {activeTab === 'pricing' && (
            <div className="space-y-6 animate-in fade-in">
              {/* Financials Card */}
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <h4 className="text-sm font-black text-pink-400 flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  <span>التسعير وهيكل الأرباح ({currencySymbol})</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">
                      سعر البيع النهائي ({currencySymbol}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      disabled={isStockOnlyMode}
                      value={sellingPrice}
                      onChange={(e) => handleSellingPriceChange(parseFloat(e.target.value) || 0)}
                      className={`w-full bg-zinc-900 border rounded-xl px-3 py-2.5 text-pink-400 font-mono text-base font-black disabled:opacity-50 ${
                        errors.sellingPrice ? 'border-rose-500' : 'border-zinc-700 focus:border-pink-400'
                      }`}
                    />
                    {errors.sellingPrice && (
                      <p className="text-[10px] text-rose-500 mt-1">{errors.sellingPrice}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">
                      سعر التكلفة ({currencySymbol}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      disabled={isStockOnlyMode}
                      value={costPrice}
                      onChange={(e) => handleCostPriceChange(parseFloat(e.target.value) || 0)}
                      className={`w-full bg-zinc-900 border rounded-xl px-3 py-2.5 text-zinc-200 font-mono text-base font-bold disabled:opacity-50 ${
                        errors.costPrice ? 'border-rose-500' : 'border-zinc-700 focus:border-pink-400'
                      }`}
                    />
                    {errors.costPrice && (
                      <p className="text-[10px] text-rose-500 mt-1">{errors.costPrice}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">
                      السعر السابق / المشطوب ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      disabled={isStockOnlyMode}
                      value={comparePrice}
                      onChange={(e) => setComparePrice(parseFloat(e.target.value) || 0)}
                      placeholder="اتركه 0 إذا لم يكن هناك خصم"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-zinc-400 font-mono text-base disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Profit calculation summary */}
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="text-zinc-400 block text-[10px]">هامش الربح النقدي للحبة:</span>
                    <strong className="text-emerald-400 font-mono text-sm font-bold">
                      {Math.max(0, sellingPrice - costPrice).toFixed(2)} {currencySymbol}
                    </strong>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[10px]">نسبة الربح المئوية:</span>
                    <strong className="text-pink-400 font-mono text-sm font-bold">
                      {costPrice > 0 ? (((sellingPrice - costPrice) / costPrice) * 100).toFixed(1) : 100}%
                    </strong>
                  </div>
                  {discountPercent > 0 && (
                    <div>
                      <span className="text-zinc-400 block text-[10px]">نسبة الخصم المعروضة للزبون:</span>
                      <strong className="text-rose-400 font-mono text-sm font-bold">
                        {discountPercent}% خصم خاص
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Inventory Management Card */}
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  <Package className="w-4 h-4 text-pink-400" />
                  <span>المخزون والتحكم في المستودعات</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">
                      الكمية الحالية في المخزون <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={stock}
                      onChange={(e) => setStock(parseInt(e.target.value) || 0)}
                      disabled={hasVariants}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-emerald-400 font-mono text-base font-bold disabled:opacity-50"
                    />
                    {hasVariants && (
                      <p className="text-[10px] text-pink-400 mt-1">
                        * يتم حساب الإجمالي تلقائيًا من مجموع مخزون الخيارات (Variants)
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">
                      حد تنبيه انخفاض المخزون (Low Stock Alert):
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={minStockThreshold}
                      onChange={(e) => setMinStockThreshold(parseInt(e.target.value) || 5)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-zinc-200 font-mono"
                    />
                  </div>
                </div>

                {/* Real-time Stock Status Indicator */}
                <div className={`p-3 rounded-xl border flex items-center gap-2 text-xs transition-colors ${
                  stock <= minStockThreshold
                    ? 'bg-pink-950/40 border-pink-800/60 text-pink-300'
                    : 'bg-emerald-950/30 border-emerald-800/50 text-emerald-300'
                }`}>
                  {stock <= minStockThreshold ? (
                    <>
                      <AlertTriangle className="w-4 h-4 shrink-0 text-pink-400" />
                      <span>
                        <strong>تنبيه انخفاض المخزون:</strong> الكمية الحالية ({stock} {unit}) مساوية أو أقل من حد التنبيه ({minStockThreshold} {unit}) — سيُدرج هذا الصنف في تقارير وتنبيهات المخزون الحرج لتوريده.
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong>المخزون آمن:</strong> الكمية الحالية ({stock} {unit}) أعلى من حد التنبيه ({minStockThreshold} {unit}) وتكفي العمليات البيعية بصورة طبيعية.
                      </span>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">موقع التخزين أو الفرع:</label>
                    <input
                      type="text"
                      value={storageLocation}
                      onChange={(e) => setStorageLocation(e.target.value)}
                      placeholder="الفرع الرئيسي / رف C-12"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-6">
                    <label className="relative flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowBackorder}
                        onChange={(e) => setAllowBackorder(e.target.checked)}
                        className="w-4 h-4 rounded text-pink-500 focus:ring-0 bg-zinc-800 border-zinc-700"
                      />
                      <span className="text-zinc-300 font-semibold">
                        السماح للعملاء بالطلب حتى عند نفاد المخزون (Backorder)
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: VARIANTS SYSTEM */}
          {activeTab === 'variants' && (
            <div className="space-y-6 animate-in fade-in">
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-pink-400" />
                      <span>نظام الخيارات المتعددة (Product Variants)</span>
                    </h4>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      توليد خيارات الأحجام، الألوان، النكهات، والتركيزات مع تخصيص السعر والمخزون والباركود لكل خيار
                    </p>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasVariants}
                      onChange={(e) => setHasVariants(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-600"></div>
                    <span className="mr-3 text-xs font-bold text-zinc-300">
                      {hasVariants ? 'مفعل' : 'معطل'}
                    </span>
                  </label>
                </div>

                {hasVariants && (
                  <div className="space-y-5 pt-3 border-t border-zinc-800">
                    {/* Groups Configuration */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-pink-400">مجموعات الخيارات المحددة:</span>
                      </div>

                      {variantGroups.map((group) => (
                        <div key={group.id} className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <strong className="text-zinc-200 text-xs font-bold">{group.name}</strong>
                            <button
                              type="button"
                              onClick={() => removeVariantGroup(group.id)}
                              className="text-zinc-500 hover:text-rose-400 text-[11px]"
                            >
                              حذف المجموعة
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {group.values.map((val) => (
                              <span
                                key={val}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-medium border border-zinc-700"
                              >
                                <span>{val}</span>
                                <button
                                  type="button"
                                  onClick={() => removeValueFromGroup(group.id, val)}
                                  className="text-zinc-400 hover:text-rose-400"
                                >
                                  ×
                                </button>
                              </span>
                            ))}

                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                placeholder={`أضف قيمة لـ ${group.name}...`}
                                value={newGroupValueInputs[group.id] || ''}
                                onChange={(e) =>
                                  setNewGroupValueInputs({
                                    ...newGroupValueInputs,
                                    [group.id]: e.target.value,
                                  })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addValueToGroup(group.id);
                                  }
                                }}
                                className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => addValueToGroup(group.id)}
                                className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-pink-400 text-xs font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Add new option group input */}
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          placeholder="اسم خيار جديد (مثال: اللون، النكهة، السعة، الوزن)..."
                          className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={addVariantGroup}
                          className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold border border-zinc-700 text-xs"
                        >
                          + إضافة نوع خيار
                        </button>
                      </div>

                      {/* Generate Variants Matrix Button */}
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={generateVariantCombinations}
                          className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs shadow-md transition flex items-center justify-center gap-2"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>توليد وتحديث جدول التركيبات الممكنة (Generate Matrix)</span>
                        </button>
                      </div>
                    </div>

                    {/* Variants Table */}
                    {generatedVariants.length > 0 && (
                      <div className="space-y-2 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-zinc-300">
                            الخيارات المولدة ({generatedVariants.length} خيار):
                          </span>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-zinc-800">
                          <table className="w-full text-right text-xs">
                            <thead className="bg-zinc-950 text-zinc-400 border-b border-zinc-800">
                              <tr>
                                <th className="p-2.5">الخيار</th>
                                <th className="p-2.5">SKU</th>
                                <th className="p-2.5">الباركود</th>
                                <th className="p-2.5">سعر البيع</th>
                                <th className="p-2.5">المخزون</th>
                                <th className="p-2.5 text-left">إجراء</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800">
                              {generatedVariants.map((v, i) => (
                                <tr key={v.id} className="hover:bg-zinc-900/50">
                                  <td className="p-2.5 font-bold text-white whitespace-nowrap">
                                    {v.title}
                                  </td>
                                  <td className="p-2.5">
                                    <input
                                      type="text"
                                      value={v.sku}
                                      onChange={(e) => {
                                        const updated = [...generatedVariants];
                                        updated[i].sku = e.target.value;
                                        setGeneratedVariants(updated);
                                      }}
                                      className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-[11px] font-mono w-28 text-white"
                                    />
                                  </td>
                                  <td className="p-2.5">
                                    <input
                                      type="text"
                                      value={v.barcode}
                                      onChange={(e) => {
                                        const updated = [...generatedVariants];
                                        updated[i].barcode = e.target.value;
                                        setGeneratedVariants(updated);
                                      }}
                                      className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-[11px] font-mono w-28 text-white"
                                    />
                                  </td>
                                  <td className="p-2.5">
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.5"
                                      value={v.price}
                                      onChange={(e) => {
                                        const updated = [...generatedVariants];
                                        updated[i].price = parseFloat(e.target.value) || 0;
                                        setGeneratedVariants(updated);
                                      }}
                                      className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-[11px] font-mono w-20 text-pink-400 font-bold"
                                    />
                                  </td>
                                  <td className="p-2.5">
                                    <input
                                      type="number"
                                      min="0"
                                      value={v.stock}
                                      onChange={(e) => {
                                        const updated = [...generatedVariants];
                                        updated[i].stock = parseInt(e.target.value) || 0;
                                        setGeneratedVariants(updated);
                                      }}
                                      className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-[11px] font-mono w-16 text-emerald-400 font-bold"
                                    />
                                  </td>
                                  <td className="p-2.5 text-left">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setGeneratedVariants(generatedVariants.filter((_, idx) => idx !== i));
                                      }}
                                      className="text-zinc-500 hover:text-rose-400 p-1"
                                      title="حذف هذا الخيار"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: DYNAMIC CUSTOM ATTRIBUTES */}
          {activeTab === 'attributes' && (
            <div className="space-y-6 animate-in fade-in">
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-pink-400" />
                      <span>
                        المواصفات والخصائص الخاصة بـ ({stores.find((s) => s.id === storeId)?.nameAr})
                      </span>
                    </h4>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      حقول ذكية ومخصصة حسب طبيعة المتجر التجاري مع إمكانية إضافة خصائص جديدة لأي متجر
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setNewAttrModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-pink-400 border border-zinc-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة خاصية جديدة للقسم</span>
                  </button>
                </div>

                {/* Form fields for dynamic attributes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {attributeDefinitions.map((def) => {
                    const currentVal = customAttributesValues[def.key] ?? '';
                    return (
                      <div key={def.id} className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                        <label className="block text-zinc-300 font-bold text-xs">
                          {def.nameAr}
                        </label>

                        {def.type === 'select' && def.options ? (
                          <select
                            value={currentVal}
                            onChange={(e) =>
                              setCustomAttributesValues({
                                ...customAttributesValues,
                                [def.key]: e.target.value,
                              })
                            }
                            className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                          >
                            <option value="">-- اختر من القائمة --</option>
                            {def.options.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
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
                            className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white font-mono"
                          />
                        ) : (
                          <input
                            type="text"
                            value={currentVal}
                            onChange={(e) =>
                              setCustomAttributesValues({
                                ...customAttributesValues,
                                [def.key]: e.target.value,
                              })
                            }
                            placeholder={`أدخل ${def.nameAr}...`}
                            className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: STOREFRONT PRESENTATION & SEO */}
          {activeTab === 'storefront' && (
            <div className="space-y-6 animate-in fade-in">
              {/* Badges & Flags */}
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <h4 className="text-sm font-black text-pink-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>شارات وتفضيلات العرض في المتجر</span>
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'featured', label: 'منتج مميز (Featured)', val: isFeatured, set: setIsFeatured },
                    { id: 'bestseller', label: 'الأكثر مبيعًا (Bestseller)', val: isBestseller, set: setIsBestseller },
                    { id: 'isNew', label: 'وصل حديثًا (New)', val: isNewItem, set: setIsNewItem },
                    { id: 'showHome', label: 'يظهر في الصفحة الرئيسية', val: showOnHome, set: setShowOnHome },
                    { id: 'available', label: 'متاح للطلب الفوري', val: availableForOrder, set: setAvailableForOrder },
                    { id: 'showPrice', label: 'إظهار السعر للعملاء', val: showPrice, set: setShowPrice },
                    { id: 'showCart', label: 'إظهار زر إضافة للسلة', val: showAddToCart, set: setShowAddToCart },
                  ].map((flag) => (
                    <label
                      key={flag.id}
                      className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center gap-2.5 cursor-pointer hover:border-zinc-700 transition"
                    >
                      <input
                        type="checkbox"
                        checked={flag.val}
                        onChange={(e) => flag.set(e.target.checked)}
                        className="w-4 h-4 rounded text-pink-500 focus:ring-0 bg-zinc-800 border-zinc-700"
                      />
                      <span className="text-zinc-300 font-bold text-xs">{flag.label}</span>
                    </label>
                  ))}
                </div>

                {/* Display Order & Tags */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">ترتيب العرض (Sort Order):</label>
                    <input
                      type="number"
                      value={sortOrder}
                      onChange={(e) => setSortOrder(parseInt(e.target.value) || 1)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">وسوم البحث (Tags):</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTag();
                          }
                        }}
                        placeholder="أدخل وسم واضغط إضافة..."
                        className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddTag}
                        className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-pink-400 font-bold"
                      >
                        إضافة
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {tags.map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-0.5 rounded-lg bg-zinc-800 text-zinc-300 text-[11px] font-semibold flex items-center gap-1"
                        >
                          <span>#{t}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(t)}
                            className="text-zinc-500 hover:text-rose-400"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* SEO Settings */}
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  <Search className="w-4 h-4 text-pink-400" />
                  <span>تهيئة محركات البحث (SEO & URLs)</span>
                </h4>

                <div className="space-y-3">
                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">الرابط المخصص (Slug):</label>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="e.g. aged-trat-oud-royal"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">عنوان الميتا (Meta Title):</label>
                    <input
                      type="text"
                      value={metaTitle}
                      onChange={(e) => setMetaTitle(e.target.value)}
                      placeholder="العنوان الذي يظهر في جوجل..."
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-bold mb-1">وصف الميتا (Meta Description):</label>
                    <textarea
                      rows={2}
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                      placeholder="ملخص محتوى الصفحة لجوجل ومحركات البحث..."
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-white text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Modal Footer Controls */}
          <div className="p-4 border-t border-zinc-800 bg-zinc-950 flex flex-wrap items-center justify-between gap-3 sticky bottom-0 z-20">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-400">
                المتجر: <strong className="text-white">{stores.find((s) => s.id === storeId)?.nameAr}</strong>
              </span>
              <span>·</span>
              <span className="text-[11px] text-zinc-400">
                الصور: <strong className="text-pink-400">{images.length}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold transition text-xs"
              >
                إلغاء التراجع
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-black text-xs shadow-xl transition disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'جاري التحقق والحفظ...'
                    : activeProduct
                    ? 'حفظ التعديلات والتحديث الفوري'
                    : 'اعتماد وحفظ المنتج في المنظومة'}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Sub-Modal: Add New Dynamic Custom Attribute */}
        {newAttrModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleAddNewCustomAttribute}
              className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-5 shadow-2xl space-y-4 text-xs"
            >
              <h4 className="text-sm font-black text-white">إضافة خاصية جديدة لمجموعة خصائص القسم</h4>
              <div>
                <label className="block text-zinc-400 mb-1">اسم الخاصية بالعربية *</label>
                <input
                  type="text"
                  required
                  value={newAttrName}
                  onChange={(e) => setNewAttrName(e.target.value)}
                  placeholder="مثال: مدة الثبات، سعة التانك، نوع الخشب..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">نوع حقل الإدخال:</label>
                <select
                  value={newAttrType}
                  onChange={(e) => setNewAttrType(e.target.value as any)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="text">نص حر (Text)</option>
                  <option value="select">قائمة منسدلة بخيارات (Select)</option>
                  <option value="number">رقمي (Number)</option>
                </select>
              </div>

              {newAttrType === 'select' && (
                <div>
                  <label className="block text-zinc-400 mb-1">الخيارات المتاحة (افصل بينها بفاصلة ,):</label>
                  <input
                    type="text"
                    value={newAttrOptions}
                    onChange={(e) => setNewAttrOptions(e.target.value)}
                    placeholder="خيار 1, خيار 2, خيار 3"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-pink-600 text-white font-bold"
                >
                  حفظ وتفعيل الخاصية
                </button>
                <button
                  type="button"
                  onClick={() => setNewAttrModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </div>
  );
};
