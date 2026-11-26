const productGrid = document.querySelector("#product-grid");
const categoryList = document.querySelector("#category-list");
const resultsCount = document.querySelector("#results-count");
const statusMessage = document.querySelector("#status-message");
const searchInput = document.querySelector("#search-input");
const sortSelect = document.querySelector("#sort-select");
const favoritesFilter = document.querySelector("#favorites-filter");
const cartDialog = document.querySelector("#cart-dialog");
const cartItems = document.querySelector("#cart-items");
const cartEmpty = document.querySelector("#cart-empty");
const cartCount = document.querySelector("#cart-count");
const dialogCartCount = document.querySelector("#dialog-cart-count");
const cartSubtotal = document.querySelector("#cart-subtotal");
const toast = document.querySelector("#toast");
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

let products = [];
let selectedCategory = "all";
let favoritesOnly = false;
let toastTimeout;
const favorites = new Set();
const cart = new Map();

document.querySelector("#year").textContent = new Date().getFullYear();

function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove("is-visible"), 2200);
}

function renderCategories() {
    const categories = ["all", ...new Set(products.map(product => product.category))];
    categoryList.replaceChildren();

    categories.forEach(category => {
        const button = makeElement("button", "category-button", category);
        button.type = "button";
        button.dataset.category = category;
        button.setAttribute("aria-pressed", String(selectedCategory === category));
        categoryList.append(button);
    });
}

function getVisibleProducts() {
    const query = searchInput.value.trim().toLowerCase();
    const visibleProducts = products.filter(product => {
        const matchesCategory = selectedCategory === "all" || product.category === selectedCategory;
        const matchesFavorite = !favoritesOnly || favorites.has(product.id);
        const searchableText = `${product.title} ${product.description} ${product.category}`.toLowerCase();
        return matchesCategory && matchesFavorite && searchableText.includes(query);
    });

    if (sortSelect.value === "price-low") visibleProducts.sort((a, b) => a.price - b.price);
    if (sortSelect.value === "price-high") visibleProducts.sort((a, b) => b.price - a.price);
    if (sortSelect.value === "rating") visibleProducts.sort((a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0));
    return visibleProducts;
}

function makeFavoriteButton(product) {
    const button = makeElement("button", "favorite-button");
    button.type = "button";
    button.dataset.favoriteId = product.id;
    button.setAttribute("aria-label", favorites.has(product.id) ? `Remove ${product.title} from favorites` : `Add ${product.title} to favorites`);
    button.setAttribute("aria-pressed", String(favorites.has(product.id)));
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 8.8c0 4.1-8.4 10-8.4 10s-8.4-5.9-8.4-10a4.5 4.5 0 0 1 8.4-2.2 4.5 4.5 0 0 1 8.4 2.2Z"></path></svg>';
    return button;
}

function makeProductCard(product, index) {
    const card = makeElement("article", "product-card");
    const imageWrap = makeElement("div", "product-image-wrap");
    const image = makeElement("img", "product-image");
    image.src = product.image;
    image.alt = product.title;
    image.loading = "lazy";
    imageWrap.append(image);

    if (index < 3) imageWrap.append(makeElement("span", "product-badge", "A little favorite"));
    imageWrap.append(makeFavoriteButton(product));

    const info = makeElement("div", "product-info");
    info.append(makeElement("p", "product-category", product.category));
    info.append(makeElement("h3", "product-title", product.title));

    const meta = makeElement("div", "product-meta");
    meta.append(makeElement("span", "product-price", currency.format(product.price)));
    const rating = product.rating?.rate;
    meta.append(makeElement("span", "product-rating", rating ? `★ ${rating} · ${product.rating.count} reviews` : "New find"));
    info.append(meta);

    const addButton = makeElement("button", "add-to-bag", "Add to bag");
    addButton.type = "button";
    addButton.dataset.addId = product.id;
    info.append(addButton);
    card.append(imageWrap, info);
    return card;
}

function renderProducts() {
    const visibleProducts = getVisibleProducts();
    productGrid.replaceChildren(...visibleProducts.map(makeProductCard));
    productGrid.setAttribute("aria-busy", "false");
    resultsCount.textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? "lovely find" : "lovely finds"}`;
    statusMessage.hidden = visibleProducts.length > 0;
    statusMessage.replaceChildren();

    if (visibleProducts.length === 0) {
        statusMessage.textContent = products.length
            ? "Nothing here just yet. Try another search or category."
            : "We couldn't load the collection. Check your connection and try again.";
        if (products.length === 0) {
            const retryButton = makeElement("button", "", "Try again");
            retryButton.type = "button";
            retryButton.addEventListener("click", loadProducts);
            statusMessage.append(retryButton);
        }
    }
}

function renderCart() {
    cartItems.replaceChildren();
    let itemCount = 0;
    let subtotal = 0;

    cart.forEach((quantity, id) => {
        const product = products.find(item => item.id === id);
        if (!product) return;
        itemCount += quantity;
        subtotal += product.price * quantity;

        const item = makeElement("article", "cart-item");
        const image = makeElement("img");
        image.src = product.image;
        image.alt = "";
        const details = makeElement("div");
        details.append(makeElement("h3", "cart-item-title", product.title));
        details.append(makeElement("span", "cart-item-price", currency.format(product.price)));

        const quantityControl = makeElement("div", "quantity-control");
        const decrease = makeElement("button", "", "−");
        decrease.type = "button";
        decrease.dataset.cartAction = "decrease";
        decrease.dataset.cartId = id;
        decrease.setAttribute("aria-label", `Remove one ${product.title}`);
        const amount = makeElement("span", "", String(quantity));
        const increase = makeElement("button", "", "+");
        increase.type = "button";
        increase.dataset.cartAction = "increase";
        increase.dataset.cartId = id;
        increase.setAttribute("aria-label", `Add one ${product.title}`);
        quantityControl.append(decrease, amount, increase);
        details.append(quantityControl);

        const remove = makeElement("button", "remove-item", "Remove");
        remove.type = "button";
        remove.dataset.cartAction = "remove";
        remove.dataset.cartId = id;
        remove.setAttribute("aria-label", `Remove ${product.title} from bag`);
        item.append(image, details, remove);
        cartItems.append(item);
    });

    cartCount.textContent = String(itemCount);
    dialogCartCount.textContent = `(${itemCount})`;
    cartSubtotal.textContent = currency.format(subtotal);
    cartEmpty.hidden = itemCount > 0;
    cartItems.hidden = itemCount === 0;
}

async function loadProducts() {
    productGrid.replaceChildren();
    productGrid.setAttribute("aria-busy", "true");
    resultsCount.textContent = "Finding lovely things...";
    statusMessage.hidden = true;

    try {
        const response = await fetch("https://fakestoreapi.com/products");
        if (!response.ok) throw new Error(`Product request failed with status ${response.status}`);
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("The product service returned an unexpected response");
        products = data;
        renderCategories();
        renderProducts();
    } catch (error) {
        console.error("Could not load products:", error);
        products = [];
        resultsCount.textContent = "The collection is taking a moment.";
        statusMessage.hidden = false;
        statusMessage.textContent = "We couldn't load the collection. Check your connection and try again.";
        const retryButton = makeElement("button", "", "Try again");
        retryButton.type = "button";
        retryButton.addEventListener("click", loadProducts);
        statusMessage.append(retryButton);
        productGrid.setAttribute("aria-busy", "false");
    }
}

categoryList.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    selectedCategory = button.dataset.category;
    categoryList.querySelectorAll("[data-category]").forEach(categoryButton => {
        categoryButton.setAttribute("aria-pressed", String(categoryButton === button));
    });
    renderProducts();
});

document.querySelectorAll("[data-nav-category]").forEach(link => {
    link.addEventListener("click", () => {
        selectedCategory = link.dataset.navCategory;
        favoritesOnly = false;
        favoritesFilter.setAttribute("aria-pressed", "false");
        renderCategories();
        renderProducts();
    });
});

searchInput.addEventListener("input", renderProducts);
sortSelect.addEventListener("change", renderProducts);

favoritesFilter.addEventListener("click", () => {
    favoritesOnly = !favoritesOnly;
    favoritesFilter.setAttribute("aria-pressed", String(favoritesOnly));
    renderProducts();
    document.querySelector("#shop").scrollIntoView({ behavior: "smooth" });
});

productGrid.addEventListener("click", event => {
    const favoriteButton = event.target.closest("[data-favorite-id]");
    if (favoriteButton) {
        const id = Number(favoriteButton.dataset.favoriteId);
        if (favorites.has(id)) favorites.delete(id);
        else favorites.add(id);
        renderProducts();
        return;
    }

    const addButton = event.target.closest("[data-add-id]");
    if (!addButton) return;
    const id = Number(addButton.dataset.addId);
    cart.set(id, (cart.get(id) ?? 0) + 1);
    renderCart();
    showToast("Added to your little bag.");
});

document.querySelector("#open-cart").addEventListener("click", () => {
    renderCart();
    cartDialog.showModal();
});

document.querySelector("#close-cart").addEventListener("click", () => cartDialog.close());
cartDialog.addEventListener("click", event => {
    if (event.target === cartDialog) cartDialog.close();
});

cartItems.addEventListener("click", event => {
    const button = event.target.closest("[data-cart-action]");
    if (!button) return;
    const id = Number(button.dataset.cartId);
    const quantity = cart.get(id) ?? 0;
    if (button.dataset.cartAction === "remove" || (button.dataset.cartAction === "decrease" && quantity <= 1)) cart.delete(id);
    else if (button.dataset.cartAction === "decrease") cart.set(id, quantity - 1);
    else cart.set(id, quantity + 1);
    renderCart();
});

document.querySelector("#checkout-button").addEventListener("click", () => {
    showToast("Checkout is a demo and isn't connected yet.");
});

loadProducts();
