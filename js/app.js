document.addEventListener("DOMContentLoaded", () => {
  const session = Auth.requireAuth();
  if (!session) return;

  initUserUI(session);
  applyRoleAccess(session);
  initSidebar();
  initNavigation(session);
  initLogout();
  initAnalytics(session);
  initProducts(session);
  initUsers(session);
  initProfile(session);
});

let salesChart = null;
let categoryChart = null;
let deleteProductId = null;
let deleteUserId = null;

const PERMISSION_LABELS = {
  view_analytics: "View analytics dashboard",
  view_financials: "View pricing & financial data",
  view_products: "View product inventory",
  create_product: "Add new products",
  edit_product: "Edit products",
  delete_product: "Delete products",
  manage_users: "Manage user accounts",
  manage_profile: "Manage own profile",
};

const ROLE_PROFILES = {
  super_admin: {
    pageTitle: "Owner Profile",
    pageSubtitle: "Full system access — analytics, inventory, and staff management",
    icon: "bi-shield-check",
    responsibilities: [
      "Monitor business analytics and revenue performance",
      "Manage the full product catalog and inventory",
      "Create and manage staff accounts and roles",
      "Oversee low-stock alerts and ordering decisions",
    ],
    dashboardSections: [
      { key: "analytics", label: "Analytics", icon: "bi-bar-chart-line", permission: "view_analytics", desc: "Sales & revenue" },
      { key: "products", label: "Products", icon: "bi-box-seam", permission: "view_products", desc: "Full inventory" },
      { key: "users", label: "Users", icon: "bi-people", permission: "manage_users", desc: "Staff accounts" },
      { key: "profile", label: "Profile", icon: "bi-person-circle", permission: "manage_profile", desc: "Your account" },
    ],
    quickActions: [
      { label: "View Analytics", section: "analytics", icon: "bi-bar-chart-line", permission: "view_analytics" },
      { label: "Manage Users", section: "users", icon: "bi-people", permission: "manage_users" },
      { label: "Add Product", action: "addProduct", icon: "bi-plus-lg", permission: "create_product" },
    ],
  },
  manager: {
    pageTitle: "Manager Profile",
    pageSubtitle: "Inventory and analytics access — manage stock and track performance",
    icon: "bi-clipboard-data",
    responsibilities: [
      "Track inventory levels and stock value",
      "Add, edit, and remove products from catalog",
      "Review sales analytics and category breakdowns",
      "Respond to low-stock and out-of-stock alerts",
    ],
    dashboardSections: [
      { key: "analytics", label: "Analytics", icon: "bi-bar-chart-line", permission: "view_analytics", desc: "Sales & revenue" },
      { key: "products", label: "Products", icon: "bi-box-seam", permission: "view_products", desc: "Manage inventory" },
      { key: "users", label: "Users", icon: "bi-people", permission: "manage_users", desc: "Staff accounts" },
      { key: "profile", label: "Profile", icon: "bi-person-circle", permission: "manage_profile", desc: "Your account" },
    ],
    quickActions: [
      { label: "View Analytics", section: "analytics", icon: "bi-bar-chart-line", permission: "view_analytics" },
      { label: "Manage Products", section: "products", icon: "bi-box-seam", permission: "view_products" },
      { label: "Add Product", action: "addProduct", icon: "bi-plus-lg", permission: "create_product" },
    ],
  },
  bartender: {
    pageTitle: "Bartender Profile",
    pageSubtitle: "Bar service access — view stock availability during shifts",
    icon: "bi-cup-straw",
    responsibilities: [
      "Check product availability before and during service",
      "Monitor low-stock and out-of-stock items",
      "Look up product categories and ABV levels",
      "Update personal account settings",
    ],
    dashboardSections: [
      { key: "analytics", label: "Analytics", icon: "bi-bar-chart-line", permission: "view_analytics", desc: "Sales & revenue" },
      { key: "products", label: "Products", icon: "bi-box-seam", permission: "view_products", desc: "View inventory" },
      { key: "users", label: "Users", icon: "bi-people", permission: "manage_users", desc: "Staff accounts" },
      { key: "profile", label: "Profile", icon: "bi-person-circle", permission: "manage_profile", desc: "Your account" },
    ],
    quickActions: [
      { label: "Browse Inventory", section: "products", icon: "bi-box-seam", permission: "view_products" },
      { label: "Low Stock Items", section: "products", icon: "bi-exclamation-triangle", permission: "view_products", filter: "low-stock" },
    ],
  },
};

function avatarUrl(name) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=b45309&color=fff`;
}

function formatCurrency(value) {
  return "$" + value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function categoryClass(category) {
  return "category-" + category.toLowerCase();
}

function roleBadge(roleKey) {
  return `<span class="role-badge ${roleKey}">${Auth.getRoleLabel(roleKey)}</span>`;
}

function canShow(session, permissionList) {
  const perms = permissionList.split(",").map((p) => p.trim());
  return perms.some((p) => Auth.can(session, p));
}

/* ── Role-based UI ── */
function applyRoleAccess(session) {
  document.querySelectorAll("[data-nav-permission]").forEach((el) => {
    const allowed = Auth.can(session, el.dataset.navPermission);
    el.classList.toggle("hidden-by-role", !allowed);
  });

  document.querySelectorAll("[data-permission]").forEach((el) => {
    const allowed = canShow(session, el.dataset.permission);
    el.classList.toggle("hidden-by-role", !allowed);
  });

  const defaultSection = Auth.can(session, "view_analytics")
    ? "analytics"
    : Auth.can(session, "view_products")
      ? "products"
      : "profile";

  navigateTo(defaultSection);

  const productsSubtitle = document.querySelector("#section-products .page-subtitle");
  if (productsSubtitle && !Auth.can(session, "edit_product")) {
    productsSubtitle.textContent = "View available inventory and stock levels";
  }
}

/* ── User UI ── */
function initUserUI(session) {
  document.getElementById("sidebarAvatar").src = avatarUrl(session.name);
  document.getElementById("navbarAvatar").src = avatarUrl(session.name);
  document.getElementById("sidebarUserName").textContent = session.name;
  document.getElementById("sidebarUserRole").textContent = session.role;
  document.getElementById("navbarUserName").textContent = session.name;
}

/* ── Sidebar ── */
function initSidebar() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebarOverlay");
  const toggleBtn = document.getElementById("sidebarToggle");
  const closeBtn = document.getElementById("sidebarClose");

  function openSidebar() {
    sidebar.classList.add("open");
    overlay.classList.add("show");
    document.body.style.overflow = "hidden";
  }

  function closeSidebar() {
    sidebar.classList.remove("open");
    overlay.classList.remove("show");
    document.body.style.overflow = "";
  }

  toggleBtn.addEventListener("click", () => {
    sidebar.classList.contains("open") ? closeSidebar() : openSidebar();
  });

  closeBtn.addEventListener("click", closeSidebar);
  overlay.addEventListener("click", closeSidebar);

  window.addEventListener("resize", () => {
    if (window.innerWidth >= 992) closeSidebar();
  });
}

/* ── Navigation ── */
function navigateTo(section) {
  const session = Auth.getSession();
  const sectionPermissions = {
    analytics: "view_analytics",
    products: "view_products",
    users: "manage_users",
    profile: "manage_profile",
  };

  if (sectionPermissions[section] && !Auth.can(session, sectionPermissions[section])) {
    section = Auth.can(session, "view_products") ? "products" : "profile";
  }

  document.querySelectorAll(".sidebar-nav .nav-link").forEach((link) => {
    if (link.closest(".hidden-by-role")) return;
    link.classList.toggle("active", link.dataset.section === section);
  });

  document.querySelectorAll(".app-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `section-${section}`);
  });

  if (section === "analytics") renderAnalytics();
  if (section === "products") renderProducts();
  if (section === "users") renderUsers();
  if (section === "profile") renderProfile();
}

function initNavigation() {
  document.querySelectorAll("[data-section]").forEach((el) => {
    el.addEventListener("click", () => navigateTo(el.dataset.section));
  });
}

function initLogout() {
  document.getElementById("logoutBtn").addEventListener("click", () => {
    Auth.logout();
    window.location.href = "index.html";
  });
}

/* ── Analytics ── */
function initAnalytics(session) {
  if (!Auth.can(session, "view_analytics")) return;

  renderAnalytics();
  initCharts();

  document.getElementById("alertBtn").addEventListener("click", () => {
    navigateTo("products");
    document.getElementById("stockFilter").value = "low-stock";
    renderProducts();
  });
}

function renderAnalytics() {
  if (!Auth.can(Auth.getSession(), "view_analytics")) return;

  const analytics = DataStore.getAnalytics();
  const showFinancials = Auth.can(Auth.getSession(), "view_financials");

  document.getElementById("analyticsStats").innerHTML = `
    <div class="col-sm-6 col-xl-3">
      <div class="stat-card">
        <div class="stat-card-icon bg-primary-subtle text-primary" style="background:#fef3c7!important;color:#b45309!important">
          <i class="bi bi-box-seam"></i>
        </div>
        <div class="stat-card-body">
          <p class="stat-label">Total Products</p>
          <h3 class="stat-value">${analytics.totalProducts}</h3>
          <span class="stat-change positive"><i class="bi bi-check-circle"></i> Active SKUs</span>
        </div>
      </div>
    </div>
    ${showFinancials ? `
    <div class="col-sm-6 col-xl-3">
      <div class="stat-card">
        <div class="stat-card-icon bg-success-subtle text-success">
          <i class="bi bi-currency-dollar"></i>
        </div>
        <div class="stat-card-body">
          <p class="stat-label">Inventory Value</p>
          <h3 class="stat-value">${formatCurrency(analytics.inventoryValue)}</h3>
          <span class="stat-change positive"><i class="bi bi-arrow-up-short"></i> Total stock value</span>
        </div>
      </div>
    </div>` : `
    <div class="col-sm-6 col-xl-3">
      <div class="stat-card">
        <div class="stat-card-icon bg-success-subtle text-success">
          <i class="bi bi-stack"></i>
        </div>
        <div class="stat-card-body">
          <p class="stat-label">Total Units</p>
          <h3 class="stat-value">${analytics.totalStock.toLocaleString()}</h3>
          <span class="stat-change positive"><i class="bi bi-check-circle"></i> In inventory</span>
        </div>
      </div>
    </div>`}
    <div class="col-sm-6 col-xl-3">
      <div class="stat-card">
        <div class="stat-card-icon bg-warning-subtle text-warning">
          <i class="bi bi-exclamation-triangle"></i>
        </div>
        <div class="stat-card-body">
          <p class="stat-label">Low Stock Items</p>
          <h3 class="stat-value">${analytics.lowStockCount}</h3>
          <span class="stat-change ${analytics.lowStockCount > 0 ? "negative" : "positive"}">
            <i class="bi bi-${analytics.lowStockCount > 0 ? "exclamation-circle" : "check-circle"}"></i>
            Needs attention
          </span>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-xl-3">
      <div class="stat-card">
        <div class="stat-card-icon bg-danger-subtle text-danger">
          <i class="bi bi-x-circle"></i>
        </div>
        <div class="stat-card-body">
          <p class="stat-label">Out of Stock</p>
          <h3 class="stat-value">${analytics.outOfStockCount}</h3>
          <span class="stat-change ${analytics.outOfStockCount > 0 ? "negative" : "positive"}">
            <i class="bi bi-${analytics.outOfStockCount > 0 ? "exclamation-circle" : "check-circle"}"></i>
            Unavailable items
          </span>
        </div>
      </div>
    </div>`;

  const alertEl = document.getElementById("lowStockAlert");
  const badgeEl = document.getElementById("alertBadge");

  if (analytics.lowStockCount > 0 && Auth.can(Auth.getSession(), "view_products")) {
    badgeEl.style.display = "flex";
    badgeEl.textContent = analytics.lowStockCount;
    alertEl.style.display = "block";
    alertEl.innerHTML = `
      <div class="alert alert-warning alert-low-stock mb-0">
        <i class="bi bi-exclamation-triangle me-2"></i>
        <strong>${analytics.lowStockCount} product(s)</strong> are running low on stock:
        ${analytics.lowStockProducts.map((p) => p.name).join(", ")}.
      </div>`;
  } else {
    badgeEl.style.display = "none";
    alertEl.style.display = "none";
  }

  if (showFinancials) {
    const topProducts = DataStore.getProducts()
      .map((p) => ({ ...p, totalValue: p.stock * p.price }))
      .sort((a, b) => b.totalValue - a.totalValue)
      .slice(0, 5);

    document.querySelector("#topProductsTable tbody").innerHTML = topProducts
      .map(
        (p) => `
      <tr>
        <td>
          <div class="product-cell">
            <div class="product-icon" style="background:#fef3c7">${DataStore.categoryIcons[p.category] || "🍾"}</div>
            <div>
              <div class="fw-semibold">${p.name}</div>
              <div class="text-muted small">${p.sku}</div>
            </div>
          </div>
        </td>
        <td><span class="category-badge ${categoryClass(p.category)}">${p.category}</span></td>
        <td>${p.stock}</td>
        <td>${formatCurrency(p.price)}</td>
        <td class="fw-semibold">${formatCurrency(p.totalValue)}</td>
      </tr>`
      )
      .join("");
  }
}

function initCharts() {
  const salesCtx = document.getElementById("salesChart");
  const catCtx = document.getElementById("categoryChart");
  if (!salesCtx || !catCtx) return;

  const salesData = DataStore.salesByMonth;

  salesChart = new Chart(salesCtx.getContext("2d"), {
    type: "line",
    data: {
      labels: salesData.labels,
      datasets: [
        {
          label: "Revenue ($)",
          data: salesData.revenue,
          borderColor: "#b45309",
          backgroundColor: "rgba(180, 83, 9, 0.1)",
          borderWidth: 2.5,
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointBackgroundColor: "#b45309",
        },
        {
          label: "Units Sold",
          data: salesData.units,
          borderColor: "#10b981",
          backgroundColor: "transparent",
          borderWidth: 2,
          tension: 0.4,
          pointRadius: 3,
          pointBackgroundColor: "#10b981",
          yAxisID: "y1",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { position: "top", align: "end", labels: { usePointStyle: true, padding: 16, font: { size: 12 } } },
        tooltip: { backgroundColor: "#1c1917", padding: 12, cornerRadius: 8 },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, color: "#78716c" } },
        y: {
          beginAtZero: true,
          grid: { color: "rgba(0,0,0,0.05)" },
          ticks: { font: { size: 11 }, color: "#78716c", callback: (v) => "$" + v.toLocaleString() },
        },
        y1: {
          position: "right",
          beginAtZero: true,
          grid: { drawOnChartArea: false },
          ticks: { font: { size: 11 }, color: "#78716c" },
        },
      },
    },
  });

  const catData = DataStore.salesByCategory;
  const catColors = ["#b45309", "#9d174d", "#854d0e", "#3730a3", "#c2410c", "#065f46", "#713f12"];

  categoryChart = new Chart(catCtx.getContext("2d"), {
    type: "doughnut",
    data: {
      labels: catData.labels,
      datasets: [{ data: catData.values, backgroundColor: catColors, borderWidth: 0 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom", labels: { usePointStyle: true, padding: 12, font: { size: 11 } } },
        tooltip: { backgroundColor: "#1c1917", padding: 12, cornerRadius: 8, callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.raw}%` } },
      },
      cutout: "60%",
    },
  });
}

/* ── Products ── */
function initProducts(session) {
  if (!Auth.can(session, "view_products")) return;

  renderProducts();

  document.getElementById("productSearch").addEventListener("input", renderProducts);
  document.getElementById("categoryFilter").addEventListener("change", renderProducts);
  document.getElementById("stockFilter").addEventListener("change", renderProducts);

  const addBtn = document.getElementById("addProductBtn");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (!Auth.can(Auth.getSession(), "create_product")) return;
      openProductModal();
    });
  }

  document.getElementById("productForm").addEventListener("submit", (e) => {
    e.preventDefault();
    saveProduct();
  });

  document.getElementById("productModal").addEventListener("hidden.bs.modal", () => {
    document.getElementById("productForm").reset();
    document.getElementById("productId").value = "";
    document.getElementById("productModalLabel").textContent = "Add Product";
  });

  document.getElementById("confirmDeleteBtn").addEventListener("click", () => {
    if (deleteProductId && Auth.can(Auth.getSession(), "delete_product")) {
      DataStore.deleteProduct(deleteProductId);
      deleteProductId = null;
      bootstrap.Modal.getInstance(document.getElementById("deleteModal")).hide();
      renderProducts();
      if (Auth.can(Auth.getSession(), "view_analytics")) renderAnalytics();
    }
  });
}

function getFilteredProducts() {
  const search = document.getElementById("productSearch").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const stockStatus = document.getElementById("stockFilter").value;

  return DataStore.getProducts().filter((p) => {
    const matchesSearch = !search || p.name.toLowerCase().includes(search) || p.sku.toLowerCase().includes(search);
    const matchesCategory = !category || p.category === category;
    const status = DataStore.getStockStatus(p.stock);
    const matchesStock = !stockStatus || status === stockStatus;
    return matchesSearch && matchesCategory && matchesStock;
  });
}

function renderProducts() {
  const session = Auth.getSession();
  if (!Auth.can(session, "view_products")) return;

  const products = getFilteredProducts();
  const tbody = document.querySelector("#productsTable tbody");
  const showFinancials = Auth.can(session, "view_financials");
  const canEdit = Auth.can(session, "edit_product");
  const canDelete = Auth.can(session, "delete_product");
  const colCount = 4 + (showFinancials ? 1 : 0) + 1 + (showFinancials ? 1 : 0) + (canEdit || canDelete ? 1 : 0);

  if (products.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="${colCount}">
        <div class="empty-state">
          <i class="bi bi-inbox d-block"></i>
          <p class="mb-0">No products found. Try adjusting your filters${Auth.can(session, "create_product") ? " or add a new product" : ""}.</p>
        </div>
      </td></tr>`;
  } else {
    tbody.innerHTML = products
      .map((p) => {
        let actions = "";
        if (canEdit || canDelete) {
          actions = `<td><div class="table-actions">
            ${canEdit ? `<button class="btn btn-sm edit-btn" data-id="${p.id}" title="Edit"><i class="bi bi-pencil"></i></button>` : ""}
            ${canDelete ? `<button class="btn btn-sm delete-btn" data-id="${p.id}" data-name="${p.name}" title="Delete"><i class="bi bi-trash"></i></button>` : ""}
          </div></td>`;
        }

        return `
      <tr>
        <td>
          <div class="product-cell">
            <div class="product-icon" style="background:#fef3c7">${DataStore.categoryIcons[p.category] || "🍾"}</div>
            <div>
              <div class="fw-semibold">${p.name}</div>
              <div class="text-muted small">${p.sku}</div>
            </div>
          </div>
        </td>
        <td><span class="category-badge ${categoryClass(p.category)}">${p.category}</span></td>
        <td>${p.abv}%</td>
        ${showFinancials ? `<td>${formatCurrency(p.price)}</td>` : ""}
        <td>
          <span class="stock-badge ${DataStore.getStockStatus(p.stock)}">${p.stock} — ${DataStore.getStockLabel(p.stock)}</span>
        </td>
        ${showFinancials ? `<td>${p.supplier}</td>` : ""}
        ${actions}
      </tr>`;
      })
      .join("");

    if (canEdit) {
      tbody.querySelectorAll(".edit-btn").forEach((btn) => {
        btn.addEventListener("click", () => openProductModal(parseInt(btn.dataset.id)));
      });
    }

    if (canDelete) {
      tbody.querySelectorAll(".delete-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          deleteProductId = parseInt(btn.dataset.id);
          document.getElementById("deleteProductName").textContent = btn.dataset.name;
          new bootstrap.Modal(document.getElementById("deleteModal")).show();
        });
      });
    }
  }

  document.getElementById("productsCount").textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;
}

function openProductModal(id = null) {
  const session = Auth.getSession();
  const isEdit = !!id;

  if (isEdit && !Auth.can(session, "edit_product")) return;
  if (!isEdit && !Auth.can(session, "create_product")) return;

  const modal = document.getElementById("productModal");
  document.getElementById("productModalLabel").textContent = isEdit ? "Edit Product" : "Add Product";

  if (isEdit) {
    const product = DataStore.getProducts().find((p) => p.id === id);
    if (!product) return;
    document.getElementById("productId").value = product.id;
    document.getElementById("productName").value = product.name;
    document.getElementById("productCategory").value = product.category;
    document.getElementById("productAbv").value = product.abv;
    document.getElementById("productPrice").value = product.price;
    document.getElementById("productStock").value = product.stock;
    document.getElementById("productSupplier").value = product.supplier;
    document.getElementById("productSku").value = product.sku;
  }

  new bootstrap.Modal(modal).show();
}

function saveProduct() {
  const session = Auth.getSession();
  const id = document.getElementById("productId").value;

  if (id && !Auth.can(session, "edit_product")) return;
  if (!id && !Auth.can(session, "create_product")) return;

  const product = {
    name: document.getElementById("productName").value.trim(),
    category: document.getElementById("productCategory").value,
    abv: parseFloat(document.getElementById("productAbv").value),
    price: parseFloat(document.getElementById("productPrice").value),
    stock: parseInt(document.getElementById("productStock").value),
    supplier: document.getElementById("productSupplier").value.trim(),
    sku: document.getElementById("productSku").value.trim(),
  };

  if (id) {
    DataStore.updateProduct(parseInt(id), product);
  } else {
    DataStore.addProduct(product);
  }

  bootstrap.Modal.getInstance(document.getElementById("productModal")).hide();
  renderProducts();
  if (Auth.can(session, "view_analytics")) renderAnalytics();
}

/* ── Users (Super Admin) ── */
function initUsers(session) {
  if (!Auth.can(session, "manage_users")) return;

  populateRoleSelect(document.getElementById("userRole"));
  renderUsers();

  document.getElementById("userSearch").addEventListener("input", renderUsers);
  document.getElementById("userRoleFilter").addEventListener("change", renderUsers);
  document.getElementById("userStatusFilter").addEventListener("change", renderUsers);

  document.getElementById("addUserBtn").addEventListener("click", () => openUserModal());

  document.getElementById("userForm").addEventListener("submit", (e) => {
    e.preventDefault();
    saveUser();
  });

  document.getElementById("userModal").addEventListener("hidden.bs.modal", () => {
    document.getElementById("userForm").reset();
    document.getElementById("userId").value = "";
    document.getElementById("userModalLabel").textContent = "Add User";
    document.getElementById("userPassword").required = true;
    document.getElementById("userPasswordHint").textContent = "Minimum 6 characters.";
    document.getElementById("userFormMessage").innerHTML = "";
  });

  document.getElementById("confirmDeleteUserBtn").addEventListener("click", () => {
    if (deleteUserId) {
      const result = Auth.deleteUser(deleteUserId);
      if (!result.success) {
        alert(result.message);
        return;
      }
      deleteUserId = null;
      bootstrap.Modal.getInstance(document.getElementById("deleteUserModal")).hide();
      renderUsers();
    }
  });
}

function populateRoleSelect(selectEl, selected = "") {
  selectEl.innerHTML = Auth.getAssignableRoles()
    .map((r) => `<option value="${r.key}" ${r.key === selected ? "selected" : ""}>${r.label}</option>`)
    .join("");
}

function getFilteredUsers() {
  const search = document.getElementById("userSearch").value.toLowerCase();
  const role = document.getElementById("userRoleFilter").value;
  const status = document.getElementById("userStatusFilter").value;

  return Auth.getUsers().filter((u) => {
    const matchesSearch = !search || u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search);
    const matchesRole = !role || u.roleKey === role;
    const matchesStatus = !status || u.status === status;
    return matchesSearch && matchesRole && matchesStatus;
  });
}

function renderUsers() {
  if (!Auth.can(Auth.getSession(), "manage_users")) return;

  const session = Auth.getSession();
  const users = getFilteredUsers();
  const tbody = document.querySelector("#usersTable tbody");

  tbody.innerHTML = users
    .map(
      (u) => `
    <tr>
      <td>
        <div class="user-cell">
          <img src="${avatarUrl(u.name)}" alt="${u.name}">
          <div>
            <div class="user-cell-name">${u.name}${u.id === session.id ? ' <span class="text-muted small">(you)</span>' : ""}</div>
            <div class="user-cell-id">#${String(u.id).padStart(4, "0")}</div>
          </div>
        </div>
      </td>
      <td>${u.email}</td>
      <td>${roleBadge(u.roleKey)}</td>
      <td>${u.department || "—"}</td>
      <td><span class="status-badge ${u.status === "active" ? "active" : "inactive"}">${u.status === "active" ? "Active" : "Inactive"}</span></td>
      <td>
        <div class="table-actions">
          <button class="btn btn-sm edit-user-btn" data-id="${u.id}" title="Edit"><i class="bi bi-pencil"></i></button>
          ${u.id !== session.id ? `<button class="btn btn-sm delete-user-btn" data-id="${u.id}" data-name="${u.name}" title="Delete"><i class="bi bi-trash"></i></button>` : ""}
        </div>
      </td>
    </tr>`
    )
    .join("");

  tbody.querySelectorAll(".edit-user-btn").forEach((btn) => {
    btn.addEventListener("click", () => openUserModal(parseInt(btn.dataset.id)));
  });

  tbody.querySelectorAll(".delete-user-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteUserId = parseInt(btn.dataset.id);
      document.getElementById("deleteUserName").textContent = btn.dataset.name;
      new bootstrap.Modal(document.getElementById("deleteUserModal")).show();
    });
  });

  document.getElementById("usersCount").textContent = `Showing ${users.length} user${users.length !== 1 ? "s" : ""}`;
}

function openUserModal(id = null) {
  const modal = document.getElementById("userModal");
  const isEdit = !!id;

  document.getElementById("userModalLabel").textContent = isEdit ? "Edit User" : "Add User";
  document.getElementById("userPassword").required = !isEdit;
  document.getElementById("userPasswordHint").textContent = isEdit
    ? "Leave blank to keep current password."
    : "Minimum 6 characters.";

  if (isEdit) {
    const user = Auth.getUsers().find((u) => u.id === id);
    if (!user) return;
    document.getElementById("userId").value = user.id;
    document.getElementById("userName").value = user.name;
    document.getElementById("userEmail").value = user.email;
    populateRoleSelect(document.getElementById("userRole"), user.roleKey);
    document.getElementById("userStatus").value = user.status;
    document.getElementById("userPhone").value = user.phone || "";
    document.getElementById("userDepartment").value = user.department || "";
  } else {
    populateRoleSelect(document.getElementById("userRole"));
  }

  new bootstrap.Modal(modal).show();
}

function saveUser() {
  const msgEl = document.getElementById("userFormMessage");
  const id = document.getElementById("userId").value;
  const password = document.getElementById("userPassword").value;

  const userData = {
    name: document.getElementById("userName").value.trim(),
    email: document.getElementById("userEmail").value.trim(),
    roleKey: document.getElementById("userRole").value,
    status: document.getElementById("userStatus").value,
    phone: document.getElementById("userPhone").value.trim(),
    department: document.getElementById("userDepartment").value.trim(),
  };

  let result;
  if (id) {
    const updates = { ...userData };
    if (password) updates.password = password;
    result = Auth.updateUser(parseInt(id), updates);
  } else {
    if (!password || password.length < 6) {
      msgEl.innerHTML = `<div class="alert alert-danger py-2 mb-0">Password is required (min 6 characters).</div>`;
      return;
    }
    result = Auth.createUser({ ...userData, password });
  }

  if (result.success) {
    bootstrap.Modal.getInstance(document.getElementById("userModal")).hide();
    renderUsers();
  } else {
    msgEl.innerHTML = `<div class="alert alert-danger py-2 mb-0">${result.message}</div>`;
  }
}

/* ── Profile ── */
function initProfile(session) {
  renderProfile(session);

  document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const msgEl = document.getElementById("profileMessage");
    const result = Auth.updateProfile({
      name: document.getElementById("profileName").value.trim(),
      email: document.getElementById("profileEmail").value.trim(),
      phone: document.getElementById("profilePhone").value.trim(),
      department: document.getElementById("profileDepartment").value.trim(),
      bio: document.getElementById("profileBio").value.trim(),
    });

    if (result.success) {
      initUserUI(result.user);
      renderProfile(result.user);
      msgEl.innerHTML = `<div class="alert alert-success py-2 mb-3">Profile updated successfully.</div>`;
    } else {
      msgEl.innerHTML = `<div class="alert alert-danger py-2 mb-3">${result.message}</div>`;
    }
    setTimeout(() => { msgEl.innerHTML = ""; }, 4000);
  });

  document.getElementById("passwordForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const msgEl = document.getElementById("passwordMessage");
    const current = document.getElementById("currentPassword").value;
    const newPass = document.getElementById("newPassword").value;
    const confirm = document.getElementById("confirmPassword").value;

    if (newPass !== confirm) {
      msgEl.innerHTML = `<div class="alert alert-danger py-2 mb-3">Passwords do not match.</div>`;
      return;
    }

    const result = Auth.changePassword(current, newPass);
    if (result.success) {
      document.getElementById("passwordForm").reset();
      msgEl.innerHTML = `<div class="alert alert-success py-2 mb-3">Password updated successfully.</div>`;
    } else {
      msgEl.innerHTML = `<div class="alert alert-danger py-2 mb-3">${result.message}</div>`;
    }
    setTimeout(() => { msgEl.innerHTML = ""; }, 4000);
  });
}

function renderProfile(session = Auth.getSession()) {
  if (!session) return;

  const config = ROLE_PROFILES[session.roleKey] || ROLE_PROFILES.bartender;
  const analytics = DataStore.getAnalytics();
  const userRecord = Auth.getUsers().find((u) => u.id === session.id) || session;
  const jobTitle = userRecord.jobTitle || session.jobTitle || Auth.getRoleLabel(session.roleKey);
  const bio = userRecord.bio || session.bio || "";

  document.getElementById("profilePageTitle").textContent = config.pageTitle;
  document.getElementById("profilePageSubtitle").textContent = config.pageSubtitle;

  const headerEl = document.getElementById("profileHeader");
  headerEl.className = `profile-header profile-header--${session.roleKey}`;
  headerEl.innerHTML = `
    <img src="${avatarUrl(session.name)}" alt="${session.name}" class="profile-avatar-lg">
    <div>
      <h2 class="profile-name">${session.name}</h2>
      <p class="profile-job-title">${jobTitle}</p>
      <div class="role-profile-badge">
        <i class="bi ${config.icon}"></i>
        ${Auth.getRoleLabel(session.roleKey)}
      </div>
    </div>
    <div class="profile-stats">${renderProfileStats(session, analytics)}</div>`;

  document.getElementById("profileName").value = session.name;
  document.getElementById("profileEmail").value = session.email;
  document.getElementById("profilePhone").value = session.phone || "";
  document.getElementById("profileDepartment").value = session.department || "";
  document.getElementById("profileBio").value = bio;
  document.getElementById("accountRole").innerHTML = roleBadge(session.roleKey);
  document.getElementById("accountJobTitle").textContent = jobTitle;
  document.getElementById("accountDepartment").textContent = session.department || "—";
  document.getElementById("accountJoined").textContent = session.joined || "—";
  document.getElementById("accountLastLogin").textContent = session.loginAt
    ? new Date(session.loginAt).toLocaleString()
    : "—";

  renderRoleProfileContent(session, config, bio, analytics);
  renderRolePermissions(session);
}

function renderProfileStats(session, analytics) {
  if (session.roleKey === "super_admin") {
    const staffCount = Auth.getUsers().filter((u) => u.status === "active").length;
    return `
      <div><div class="profile-stat-value">${analytics.totalProducts}</div><div class="profile-stat-label">Products</div></div>
      <div><div class="profile-stat-value">${formatCurrency(analytics.inventoryValue)}</div><div class="profile-stat-label">Inventory Value</div></div>
      <div><div class="profile-stat-value">${staffCount}</div><div class="profile-stat-label">Active Staff</div></div>
      <div><div class="profile-stat-value">${analytics.lowStockCount}</div><div class="profile-stat-label">Low Stock</div></div>`;
  }

  if (session.roleKey === "manager") {
    return `
      <div><div class="profile-stat-value">${analytics.totalProducts}</div><div class="profile-stat-label">Products</div></div>
      <div><div class="profile-stat-value">${formatCurrency(analytics.inventoryValue)}</div><div class="profile-stat-label">Inventory Value</div></div>
      <div><div class="profile-stat-value">${analytics.lowStockCount}</div><div class="profile-stat-label">Low Stock</div></div>
      <div><div class="profile-stat-value">${analytics.outOfStockCount}</div><div class="profile-stat-label">Out of Stock</div></div>`;
  }

  return `
    <div><div class="profile-stat-value">${analytics.totalProducts}</div><div class="profile-stat-label">Available SKUs</div></div>
    <div><div class="profile-stat-value">${analytics.totalStock}</div><div class="profile-stat-label">Total Units</div></div>
    <div><div class="profile-stat-value">${analytics.lowStockCount}</div><div class="profile-stat-label">Running Low</div></div>
    <div><div class="profile-stat-value">${analytics.outOfStockCount}</div><div class="profile-stat-label">Unavailable</div></div>`;
}

function renderRoleProfileContent(session, config, bio, analytics) {
  const accessItems = config.dashboardSections
    .map((section) => {
      const allowed = Auth.can(session, section.permission);
      return `
        <div class="role-access-item ${allowed ? "accessible" : "restricted"}" ${allowed ? `data-goto="${section.key}"` : ""}>
          <i class="bi ${section.icon}"></i>
          <span>${section.label}</span>
          <small>${allowed ? section.desc : "No access"}</small>
        </div>`;
    })
    .join("");

  const responsibilities = config.responsibilities
    .map((item) => `<li><i class="bi bi-check2"></i>${item}</li>`)
    .join("");

  const quickActions = config.quickActions
    .filter((action) => Auth.can(session, action.permission))
    .map(
      (action) =>
        `<button type="button" class="btn btn-sm btn-outline-primary profile-action-btn"
          data-section="${action.section || ""}"
          data-action="${action.action || ""}"
          data-filter="${action.filter || ""}">
          <i class="bi ${action.icon} me-1"></i>${action.label}
        </button>`
    )
    .join("");

  const miniStats =
    session.roleKey === "bartender"
      ? `
      <div class="col-6"><div class="profile-stat-mini"><div class="profile-stat-mini-value">${analytics.totalProducts}</div><div class="profile-stat-mini-label">Products Listed</div></div></div>
      <div class="col-6"><div class="profile-stat-mini"><div class="profile-stat-mini-value">${analytics.lowStockCount}</div><div class="profile-stat-mini-label">Need Restock</div></div></div>`
      : session.roleKey === "manager"
        ? `
      <div class="col-6"><div class="profile-stat-mini"><div class="profile-stat-mini-value">${formatCurrency(analytics.avgPrice)}</div><div class="profile-stat-mini-label">Avg Unit Price</div></div></div>
      <div class="col-6"><div class="profile-stat-mini"><div class="profile-stat-mini-value">${analytics.totalStock}</div><div class="profile-stat-mini-label">Units in Stock</div></div></div>`
        : `
      <div class="col-6"><div class="profile-stat-mini"><div class="profile-stat-mini-value">${Auth.getUsers().length}</div><div class="profile-stat-mini-label">Total Users</div></div></div>
      <div class="col-6"><div class="profile-stat-mini"><div class="profile-stat-mini-value">${formatCurrency(analytics.inventoryValue)}</div><div class="profile-stat-mini-label">Total Value</div></div></div>`;

  document.getElementById("roleProfileContent").innerHTML = `
    <div class="row g-4 mb-4">
      <div class="col-lg-8">
        <div class="content-card h-100">
          <div class="content-card-header">
            <div>
              <h5 class="content-card-title">What You See as ${Auth.getRoleLabel(session.roleKey)}</h5>
              <p class="content-card-subtitle">Dashboard sections available to your role</p>
            </div>
          </div>
          <div class="content-card-body">
            ${bio ? `<p class="role-profile-intro mb-4">${bio}</p>` : ""}
            <div class="role-access-grid mb-4">${accessItems}</div>
            <h6 class="fw-semibold mb-3">Your Responsibilities</h6>
            <ul class="role-responsibility-list">${responsibilities}</ul>
          </div>
        </div>
      </div>
      <div class="col-lg-4">
        <div class="content-card mb-4">
          <div class="content-card-header">
            <h5 class="content-card-title">Quick Actions</h5>
          </div>
          <div class="content-card-body">
            <div class="profile-quick-actions">${quickActions || '<span class="text-muted small">No actions available</span>'}</div>
          </div>
        </div>
        <div class="content-card">
          <div class="content-card-header">
            <h5 class="content-card-title">At a Glance</h5>
          </div>
          <div class="content-card-body">
            <div class="row g-3">${miniStats}</div>
          </div>
        </div>
      </div>
    </div>`;

  document.querySelectorAll(".role-access-item.accessible[data-goto]").forEach((el) => {
    el.addEventListener("click", () => navigateTo(el.dataset.goto));
  });

  document.querySelectorAll(".profile-action-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.section) {
        navigateTo(btn.dataset.section);
        if (btn.dataset.filter) {
          setTimeout(() => {
            const filter = document.getElementById("stockFilter");
            if (filter) {
              filter.value = btn.dataset.filter;
              renderProducts();
            }
          }, 50);
        }
      }
      if (btn.dataset.action === "addProduct" && Auth.can(session, "create_product")) {
        openProductModal();
      }
    });
  });
}

function renderRolePermissions(session) {
  const allPermissions = Object.keys(PERMISSION_LABELS);
  const userPerms = Auth.ROLES[session.roleKey]?.permissions || [];

  document.getElementById("rolePermissionsBody").innerHTML = `
    <p class="text-muted small mb-3">Access level for <strong>${Auth.getRoleLabel(session.roleKey)}</strong>:</p>
    <ul class="permission-list">
      ${allPermissions
        .map((perm) => {
          const granted = userPerms.includes(perm);
          return `<li class="${granted ? "" : "denied"}">
            <i class="bi bi-${granted ? "check-circle-fill" : "circle"}"></i>
            ${PERMISSION_LABELS[perm]}
          </li>`;
        })
        .join("")}
    </ul>`;
}
