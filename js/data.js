const DataStore = (() => {
  const PRODUCTS_KEY = "ams_products";

  const defaultProducts = [
    { id: 1, name: "Jack Daniel's Old No. 7", category: "Whiskey", abv: 40, price: 32.99, stock: 48, supplier: "Brown-Forman", sku: "WH-001" },
    { id: 2, name: "Grey Goose Vodka", category: "Vodka", abv: 40, price: 38.50, stock: 12, supplier: "Bacardi", sku: "VK-002" },
    { id: 3, name: "Moët & Chandon Brut", category: "Wine", abv: 12, price: 54.00, stock: 24, supplier: "LVMH", sku: "WN-003" },
    { id: 4, name: "Corona Extra 6-Pack", category: "Beer", abv: 4.5, price: 9.99, stock: 120, supplier: "Constellation", sku: "BR-004" },
    { id: 5, name: "Bacardi Superior Rum", category: "Rum", abv: 40, price: 22.99, stock: 8, supplier: "Bacardi", sku: "RM-005" },
    { id: 6, name: "Hendrick's Gin", category: "Gin", abv: 41.4, price: 36.00, stock: 18, supplier: "William Grant", sku: "GN-006" },
    { id: 7, name: "Patrón Silver Tequila", category: "Tequila", abv: 40, price: 45.00, stock: 15, supplier: "Bacardi", sku: "TQ-007" },
    { id: 8, name: "Jameson Irish Whiskey", category: "Whiskey", abv: 40, price: 28.50, stock: 5, supplier: "Pernod Ricard", sku: "WH-008" },
    { id: 9, name: "Heineken 12-Pack", category: "Beer", abv: 5, price: 14.99, stock: 85, supplier: "Heineken NV", sku: "BR-009" },
    { id: 10, name: "Dom Pérignon 2013", category: "Wine", abv: 12.5, price: 249.00, stock: 6, supplier: "LVMH", sku: "WN-010" },
  ];

  const salesByMonth = {
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    revenue: [12400, 15800, 14200, 18900, 22100, 19800, 24500, 23100, 26800, 25400, 28900, 31200],
    units: [820, 1050, 940, 1180, 1420, 1290, 1560, 1480, 1720, 1610, 1840, 1980],
  };

  const salesByCategory = {
    labels: ["Whiskey", "Wine", "Beer", "Vodka", "Rum", "Gin", "Tequila"],
    values: [28, 22, 18, 12, 8, 6, 6],
  };

  function initProducts() {
    if (!localStorage.getItem(PRODUCTS_KEY)) {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(defaultProducts));
    }
  }

  function getProducts() {
    initProducts();
    return JSON.parse(localStorage.getItem(PRODUCTS_KEY));
  }

  function saveProducts(products) {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
  }

  function addProduct(product) {
    const products = getProducts();
    const id = products.length ? Math.max(...products.map((p) => p.id)) + 1 : 1;
    const newProduct = { ...product, id };
    products.push(newProduct);
    saveProducts(products);
    return newProduct;
  }

  function updateProduct(id, updates) {
    const products = getProducts();
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    products[idx] = { ...products[idx], ...updates };
    saveProducts(products);
    return products[idx];
  }

  function deleteProduct(id) {
    const products = getProducts().filter((p) => p.id !== id);
    saveProducts(products);
  }

  function getStockStatus(stock) {
    if (stock <= 0) return "out-of-stock";
    if (stock <= 10) return "low-stock";
    return "in-stock";
  }

  function getStockLabel(stock) {
    if (stock <= 0) return "Out of Stock";
    if (stock <= 10) return "Low Stock";
    return "In Stock";
  }

  function getAnalytics() {
    const products = getProducts();
    const totalProducts = products.length;
    const totalStock = products.reduce((sum, p) => sum + p.stock, 0);
    const inventoryValue = products.reduce((sum, p) => sum + p.stock * p.price, 0);
    const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= 10).length;
    const outOfStockCount = products.filter((p) => p.stock <= 0).length;
    const avgPrice = totalProducts ? products.reduce((sum, p) => sum + p.price, 0) / totalProducts : 0;

    const categoryBreakdown = {};
    products.forEach((p) => {
      categoryBreakdown[p.category] = (categoryBreakdown[p.category] || 0) + p.stock;
    });

    return {
      totalProducts,
      totalStock,
      inventoryValue,
      lowStockCount,
      outOfStockCount,
      avgPrice,
      categoryBreakdown,
      lowStockProducts: products.filter((p) => p.stock > 0 && p.stock <= 10),
    };
  }

  const categoryIcons = {
    Whiskey: "🥃",
    Wine: "🍷",
    Beer: "🍺",
    Vodka: "🍸",
    Rum: "🍹",
    Gin: "🫗",
    Tequila: "🌵",
  };

  initProducts();

  return {
    getProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    getStockStatus,
    getStockLabel,
    getAnalytics,
    salesByMonth,
    salesByCategory,
    categoryIcons,
  };
})();
