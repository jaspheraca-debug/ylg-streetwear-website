
const OWNER_ID = "d6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4";
const PHOTO_BUCKET = "product-photos";
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

let sharedProducts = [];
let currentOrders = [];

const login = document.getElementById("owner-login");
const panel = document.getElementById("owner-panel");

const money = n =>
  "₱" + Number(n || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function products() {
  return sharedProducts;
}

// LOAD PRODUCTS FROM SUPABASE
async function loadSharedProducts() {
  const { data, error } = await ylgSupabase
    .from("products")
    .select("*")
    .order("id");

  if (error) throw error;

  sharedProducts = (data || []).map(p => ({
    id: Number(p.id),
    name: p.name,
    category: p.category,
    price: Number(p.price),
    tag: p.tag || "",
    tone: p.tone || "dark",
    type: p.type || "top",
    desc: p.description || "",
    stock: Number(p.stock ?? 0),
    imageUrl: p.image_url || ""
  }));
}

// LOAD ORDERS
async function loadOrders() {
  const { data, error } = await ylgSupabase
    .from("orders")
    .select("id,order_number,items,total,status,created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;

  currentOrders = data || [];
}

// UPLOAD PRODUCT PHOTO
function validatePhoto(file) {
  if (!file) return "Choose an image first.";

  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
    return "Choose a JPG, PNG, WEBP, or GIF image.";
  }

  if (file.size > MAX_PHOTO_BYTES) {
    return "Image must be smaller than 5 MB.";
  }

  return "";
}

async function uploadProductPhoto(productId, file) {
  const problem = validatePhoto(file);
  if (problem) throw new Error(problem);

  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif"
  };

  const extension = extensions[file.type];
  const path = `${productId}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await ylgSupabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (uploadError) throw uploadError;

  const { data } = ylgSupabase.storage
    .from(PHOTO_BUCKET)
    .getPublicUrl(path);

  const publicUrl = data.publicUrl;

  const { error: updateError } = await ylgSupabase
    .from("products")
    .update({ image_url: publicUrl })
    .eq("id", Number(productId));

  if (updateError) throw updateError;

  const product = sharedProducts.find(
    p => Number(p.id) === Number(productId)
  );

  if (product) product.imageUrl = publicUrl;
}

// SHOW DASHBOARD
async function showDashboard() {
  login.classList.add("hidden");
  panel.classList.remove("hidden");

  try {
    await loadOrders();
    await loadSharedProducts();
    renderDashboard();
  } catch (error) {
    console.error("Dashboard loading error:", error);

    document.getElementById("order-rows").innerHTML =
      '<tr><td colspan="6">Could not load dashboard data. Please refresh.</td></tr>';

    alert("Could not load dashboard data: " + error.message);
  }
}

// OWNER LOGIN
document.getElementById("owner-login-form")
  .addEventListener("submit", async e => {
    e.preventDefault();

    const msg = document.getElementById("owner-login-message");
    const button = e.currentTarget.querySelector('button[type="submit"]');

    button.disabled = true;
    msg.textContent = "Signing in...";

    const email = document.getElementById("owner-email").value.trim();
    const password = document.getElementById("owner-password").value;

    const { data, error } = await ylgSupabase.auth.signInWithPassword({
      email,
      password
    });

    button.disabled = false;

    if (error) {
      msg.textContent = "Sign-in failed. Check your email and password.";
      return;
    }

    if (data.user.id !== OWNER_ID) {
      await ylgSupabase.auth.signOut();
      msg.textContent = "This account is not authorized for the YLG Owner Dashboard.";
      return;
    }

    msg.textContent = "";
    await showDashboard();
  });

// CHECK EXISTING SESSION
(async () => {
  const { data: { session } } = await ylgSupabase.auth.getSession();

  if (session) {
    if (session.user.id === OWNER_ID) {
      await showDashboard();
    } else {
      await ylgSupabase.auth.signOut();
    }
  }
})();

// LOGOUT
document.getElementById("owner-logout")
  .addEventListener("click", async () => {
    await ylgSupabase.auth.signOut();

    currentOrders = [];
    sharedProducts = [];

    panel.classList.add("hidden");
    login.classList.remove("hidden");

    document.getElementById("owner-password").value = "";
    document.getElementById("owner-login-message").textContent =
      "You have been logged out.";
  });

// RENDER DASHBOARD
function renderDashboard() {
  const p = products();
  const o = currentOrders;

  document.getElementById("stat-revenue").textContent =
    money(o.reduce((sum, order) => sum + Number(order.total || 0), 0));

  document.getElementById("stat-orders").textContent = o.length;
  document.getElementById("stat-products").textContent = p.length;

  document.getElementById("stat-low").textContent =
    p.filter(x => Number(x.stock) <= 5).length;

  // PRODUCT TABLE
  document.getElementById("product-rows").innerHTML =
    p.map(x => `
      <tr>
        <td><strong>${escapeHTML(x.name)}</strong></td>

        <td>
          <div class="photo-editor-cell">
            ${x.imageUrl
              ? `<img class="dashboard-product-thumb"
                  src="${escapeHTML(x.imageUrl)}"
                  alt="${escapeHTML(x.name)}">`
              : '<span class="tiny muted">No photo yet</span>'}

            <input
              class="photo-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-label="Choose photo for ${escapeHTML(x.name)}"
              data-photo-file="${x.id}">

            <button class="table-action" data-upload-photo="${x.id}">
              UPLOAD PHOTO
            </button>
          </div>
        </td>

        <td>${escapeHTML(x.category)}</td>
        <td>${money(x.price)}</td>

        <td>
          <input
            class="stock-input"
            type="number"
            min="0"
            value="${Number(x.stock)}"
            data-stock="${x.id}">
        </td>

        <td>
          <span class="stock-status ${Number(x.stock) <= 5 ? "low" : ""}">
            ${Number(x.stock) <= 5 ? "LOW STOCK" : "IN STOCK"}
          </span>
        </td>

        <td>
          <button class="table-action" data-delete-product="${x.id}">
            REMOVE
          </button>
        </td>
      </tr>
    `).join("") || '<tr><td colspan="7">No products yet.</td></tr>';

  // ORDER TABLE
  document.getElementById("order-rows").innerHTML =
    o.map(x => {
      const items = Array.isArray(x.items) ? x.items : [];
      const date = x.created_at
        ? new Date(x.created_at).toLocaleString("en-PH")
        : "—";

      return `
        <tr>
          <td><strong>${escapeHTML(x.order_number)}</strong></td>
          <td>${escapeHTML(date)}</td>
          <td>${items.reduce((sum, item) => sum + Number(item.qty || 0), 0)} item(s)</td>
          <td>${money(x.total)}</td>
          <td><span class="stock-status">${escapeHTML(x.status)}</span></td>
          <td>
            <button
              class="table-action"
              data-complete-order="${x.id}"
              ${x.status === "Completed" ? "disabled" : ""}>
              ${x.status === "Completed" ? "COMPLETED" : "MARK COMPLETE"}
            </button>
          </td>
        </tr>
      `;
    }).join("") || '<tr><td colspan="6">No customer orders yet.</td></tr>';
}

// ADD PRODUCT
document.getElementById("product-form")
  .addEventListener("submit", async e => {
    e.preventDefault();

    const form = e.currentTarget;
    const button = form.querySelector('button[type="submit"], button:not([type])');

    const category = document.getElementById("product-category").value;
    const file = document.getElementById("product-image").files[0];

    if (file) {
      const issue = validatePhoto(file);
      if (issue) {
        alert(issue);
        return;
      }
    }

    const newProduct = {
      id: Date.now(),
      name: document.getElementById("product-name").value.trim(),
      category,
      price: Number(document.getElementById("product-price").value),
      stock: Number(document.getElementById("product-stock").value),
      tag: "",
      tone: "dark",
      type: category === "bottoms"
        ? "bottom"
        : category === "accessories"
          ? "accessory"
          : "top",
      description: "YLG streetwear",
      image_url: ""
    };

    if (!newProduct.name || newProduct.price < 0 || newProduct.stock < 0) {
      alert("Please enter valid product details.");
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "SAVING...";
    }

    try {
      const { data, error } = await ylgSupabase
        .from("products")
        .insert(newProduct)
        .select()
        .single();

      if (error) throw error;

      await loadSharedProducts();

      if (file) {
        await uploadProductPhoto(data.id, file);
        await loadSharedProducts();
      }

      form.reset();
      renderDashboard();

      alert("Product successfully added!");
    } catch (error) {
      console.error("Add product error:", error);
      alert("Could not finish adding the product: " + error.message);

      try {
        await loadSharedProducts();
        renderDashboard();
      } catch (refreshError) {
        console.error(refreshError);
      }
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "ADD PRODUCT +";
      }
    }
  });

// UPDATE STOCK
document.addEventListener("change", async e => {
  if (!e.target.matches("[data-stock]")) return;

  const id = Number(e.target.dataset.stock);
  const stock = Math.max(0, Number(e.target.value));

  e.target.disabled = true;

  const { error } = await ylgSupabase
    .from("products")
    .update({ stock })
    .eq("id", id);

  e.target.disabled = false;

  if (error) {
    console.error("Stock update error:", error);
    alert("Could not update stock: " + error.message);
    return;
  }

  await loadSharedProducts();
  renderDashboard();
});

// DASHBOARD BUTTONS
document.addEventListener("click", async e => {

  // UPLOAD PHOTO
  const photoButton = e.target.closest("[data-upload-photo]");

  if (photoButton) {
    const id = Number(photoButton.dataset.uploadPhoto);

    const field = document.querySelector(
      `[data-photo-file="${id}"]`
    );

    const file = field?.files?.[0];
    const issue = validatePhoto(file);

    if (issue) {
      alert(issue);
      return;
    }

    photoButton.disabled = true;
    photoButton.textContent = "UPLOADING...";

    try {
      await uploadProductPhoto(id, file);
      await loadSharedProducts();
      renderDashboard();

      alert("Product photo uploaded successfully!");
    } catch (error) {
      console.error("Photo upload error:", error);

      alert(
        "Photo upload failed: " +
        error.message +
        "\n\nCheck your Supabase Storage bucket and policies."
      );

      photoButton.disabled = false;
      photoButton.textContent = "UPLOAD PHOTO";
    }

    return;
  }

  // DELETE PRODUCT
  const deleteButton = e.target.closest("[data-delete-product]");

  if (deleteButton) {
    const id = Number(deleteButton.dataset.deleteProduct);

    if (!confirm("Remove this product from your catalog?")) return;

    deleteButton.disabled = true;

    const { error } = await ylgSupabase
      .from("products")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Delete product error:", error);
      alert("Could not remove product: " + error.message);
      deleteButton.disabled = false;
      return;
    }

    await loadSharedProducts();
    renderDashboard();

    alert("Product removed.");
    return;
  }

  // COMPLETE ORDER
  const completeButton = e.target.closest("[data-complete-order]");

  if (completeButton) {
    const id = completeButton.dataset.completeOrder;

    completeButton.disabled = true;

    const { error } = await ylgSupabase
      .from("orders")
      .update({ status: "Completed" })
      .eq("id", id);

    if (error) {
      console.error("Order update error:", error);
      alert("Could not update this order: " + error.message);
      completeButton.disabled = false;
      return;
    }

    await loadOrders();
    renderDashboard();
  }
});

// REFRESH ORDERS EVERY 15 SECONDS
setInterval(async () => {
  if (!panel.classList.contains("hidden")) {
    try {
      await loadOrders();
      renderDashboard();
    } catch (error) {
      console.error("Order refresh error:", error);
    }
  }
}, 15000);
