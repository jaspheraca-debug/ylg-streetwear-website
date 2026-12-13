const PRODUCTS = [
 {id:1,name:"Oversized Signal Tee",category:"tops",price:899,tag:"BEST SELLER",tone:"red",type:"top",desc:"Heavyweight cotton / relaxed fit"},
 {id:2,name:"Core Logo Hoodie",category:"tops",price:1899,tag:"NEW",tone:"dark",type:"top",desc:"Fleece interior / everyday layer"},
 {id:3,name:"Utility Cargo Pants",category:"bottoms",price:1599,tag:"",tone:"light",type:"bottom",desc:"Relaxed fit / utility pockets"},
 {id:4,name:"After Hours Cap",category:"accessories",price:599,tag:"",tone:"red",type:"accessory",desc:"Adjustable strap / embroidered logo"},
 {id:5,name:"Citywide Graphic Tee",category:"tops",price:999,tag:"LIMITED",tone:"light",type:"top",desc:"Graphic print / boxy silhouette"},
 {id:6,name:"Trackline Joggers",category:"bottoms",price:1399,tag:"",tone:"dark",type:"bottom",desc:"Tapered leg / soft-touch fabric"}
];
const getProducts = () => JSON.parse(localStorage.getItem("ylg_products") || "null") || PRODUCTS;
let cloudProductPhotos={};
async function loadCloudProductPhotos(){try{const {data,error}=await ylgSupabase.from("product_photos").select("product_id,image_url");if(error)throw error;cloudProductPhotos=Object.fromEntries((data||[]).map(x=>[Number(x.product_id),x.image_url]));renderProducts();}catch(error){console.warn("YLG cloud product photos could not load:",error);}}
const productsWithCloudPhotos = () => getProducts().map(p=>({...p,imageUrl:cloudProductPhotos[Number(p.id)]||p.imageUrl||""}));
const money = n => "₱" + Number(n).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2});
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[ch]));
const getCart = () => JSON.parse(localStorage.getItem("yb_cart") || "[]");
const saveCart = cart => {localStorage.setItem("yb_cart",JSON.stringify(cart));updateCartUI();};
function updateCartUI(){
 const cart=getCart(), count=cart.reduce((s,x)=>s+x.qty,0);
 document.querySelectorAll(".cart-count").forEach(el=>el.textContent=count);
 const list=document.getElementById("cart-items"), total=document.getElementById("cart-total");
 if(list){list.innerHTML=cart.length?cart.map(item=>`<div class="cart-row"><span>${escapeHTML(item.name)} × ${item.qty}</span><strong>${money(item.price*item.qty)}</strong><button data-remove="${item.id}" aria-label="Remove ${escapeHTML(item.name)}">×</button></div>`).join(""):'<p class="muted tiny">Your bag is empty.</p>';}
 if(total)total.textContent=money(cart.reduce((s,x)=>s+x.price*x.qty,0));
}
function productCard(p){return `<article class="product-card"><div class="product-visual ${escapeHTML(p.type)} ${escapeHTML(p.tone)} ${p.imageUrl?"has-product-image":""}">${p.imageUrl?`<img class="product-photo" src="${escapeHTML(p.imageUrl)}" alt="${escapeHTML(p.name)}" loading="lazy" onerror="this.style.display='none'">`:""}${p.tag?`<span class="product-tag">${escapeHTML(p.tag)}</span>`:""}</div><div class="product-info"><div><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.desc)}</p></div><span class="product-price">${money(p.price)}</span></div><button class="add-btn" data-add="${Number(p.id)}" ${Number(p.stock ?? 99) < 1 ? "disabled" : ""}>${Number(p.stock ?? 99) < 1 ? "SOLD OUT" : "ADD TO BAG ＋"}</button></article>`;}
function renderProducts(){
 const featured=document.getElementById("featured-products");if(featured)featured.innerHTML=productsWithCloudPhotos().slice(0,3).map(productCard).join("");
 const grid=document.getElementById("all-products");if(!grid)return;
 let list=[...productsWithCloudPhotos()],filter=document.querySelector(".filter-btn.active")?.dataset.filter||"all";
 if(filter!=="all")list=list.filter(p=>p.category===filter);
 const sort=document.getElementById("sort-products")?.value;
 if(sort==="low")list.sort((a,b)=>a.price-b.price);if(sort==="high")list.sort((a,b)=>b.price-a.price);
 grid.innerHTML=list.map(productCard).join("");
 const count=document.getElementById("product-count");if(count)count.textContent=`${list.length} PRODUCTS`;
}
document.addEventListener("click",e=>{
 const add=e.target.closest("[data-add]");if(add){const id=Number(add.dataset.add),p=getProducts().find(x=>x.id===id),cart=getCart(),existing=cart.find(x=>x.id===id);if(!p)return;const stock=Number(p.stock??99);if((existing&&existing.qty>=stock)||(!existing&&stock<1)){alert("Sorry, this item is out of stock.");return;}existing?existing.qty++:cart.push({...p,qty:1});saveCart(cart);add.textContent="ADDED ✓";setTimeout(()=>add.textContent="ADD TO BAG ＋",900);}
 const remove=e.target.closest("[data-remove]");if(remove)saveCart(getCart().filter(x=>x.id!==Number(remove.dataset.remove)));
 const filter=e.target.closest(".filter-btn");if(filter){document.querySelectorAll(".filter-btn").forEach(b=>b.classList.remove("active"));filter.classList.add("active");renderProducts();}
 const tab=e.target.closest(".tab");if(tab){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===tab));const registering=tab.dataset.tab==="register";document.getElementById("login-form").classList.toggle("hidden",registering);document.getElementById("register-form").classList.toggle("hidden",!registering);document.getElementById("account-title").innerHTML=registering?'JOIN THE<br><span>MOVEMENT.</span>':'WELCOME<br><span>BACK.</span>';document.getElementById("account-message").textContent="";}
 const menu=e.target.closest(".menu-toggle");if(menu){const nav=document.querySelector(".main-nav"),open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));}
});
document.getElementById("sort-products")?.addEventListener("change",renderProducts);
document.getElementById("checkout-btn")?.addEventListener("click",async()=>{const cart=getCart();if(!cart.length){alert("Your bag is empty.");return;}const products=JSON.parse(localStorage.getItem("ylg_products")||"null")||PRODUCTS;for(const item of cart){const p=products.find(x=>x.id===item.id);if(!p||Number(p.stock??99)<item.qty){alert("Not enough stock for "+item.name+".");return;}}const total=cart.reduce((s,x)=>s+Number(x.price)*x.qty,0);const orderNumber="YLG-"+Date.now().toString().slice(-8);const orderItems=cart.map(({id,name,price,qty})=>({id,name,price:Number(price),qty:Number(qty)}));const button=document.getElementById("checkout-btn");button.disabled=true;button.textContent="SENDING...";try{const {error}=await ylgSupabase.from("orders").insert({order_number:orderNumber,items:orderItems,total,status:"Pending"});if(error)throw error;for(const item of cart){const p=products.find(x=>x.id===item.id);if(p&&p.stock!==undefined)p.stock-=item.qty;}localStorage.setItem("ylg_products",JSON.stringify(products));localStorage.setItem("yb_cart","[]");updateCartUI();renderProducts();loadCloudProductPhotos();alert("Order placed successfully! Your order number is "+orderNumber+". No real payment was processed.");}catch(error){console.error("YLG checkout error:",error);alert("We couldn't submit your order. Please try again. If this continues, contact the store owner.");}finally{button.disabled=false;button.textContent="CHECKOUT";}});
document.getElementById("contact-form")?.addEventListener("submit",e=>{e.preventDefault();e.currentTarget.querySelector(".form-message").textContent="Thanks! Your demo message has been recorded on this page.";e.currentTarget.reset();});
document.getElementById("register-form")?.addEventListener("submit",e=>{e.preventDefault();const name=document.getElementById("register-name").value,email=document.getElementById("register-email").value.toLowerCase(),password=document.getElementById("register-password").value;const users=JSON.parse(localStorage.getItem("yb_users")||"[]");if(users.some(u=>u.email===email)){document.getElementById("account-message").textContent="An account with this email already exists.";return;}users.push({name,email,password});localStorage.setItem("yb_users",JSON.stringify(users));document.getElementById("account-message").textContent="Account created! You can now log in.";e.currentTarget.reset();});
document.getElementById("login-form")?.addEventListener("submit",e=>{e.preventDefault();const email=document.getElementById("login-email").value.toLowerCase(),password=document.getElementById("login-password").value,users=JSON.parse(localStorage.getItem("yb_users")||"[]"),user=users.find(u=>u.email===email&&u.password===password);document.getElementById("account-message").textContent=user?`Welcome, ${user.name}! You are logged in for this demo.`:"Email or password is incorrect. Create an account first if you're new.";if(user)localStorage.setItem("yb_current_user",JSON.stringify({name:user.name,email:user.email}));});
updateCartUI();renderProducts();loadCloudProductPhotos();
