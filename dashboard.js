const DEFAULT_PRODUCTS=[
{id:1,name:"Oversized Signal Tee",category:"tops",price:899,tag:"BEST SELLER",tone:"red",type:"top",desc:"Heavyweight cotton / relaxed fit",stock:18},
{id:2,name:"Core Logo Hoodie",category:"tops",price:1899,tag:"NEW",tone:"dark",type:"top",desc:"Fleece interior / everyday layer",stock:12},
{id:3,name:"Utility Cargo Pants",category:"bottoms",price:1599,tag:"",tone:"light",type:"bottom",desc:"Relaxed fit / utility pockets",stock:8},
{id:4,name:"After Hours Cap",category:"accessories",price:599,tag:"",tone:"red",type:"accessory",desc:"Adjustable strap / embroidered logo",stock:4},
{id:5,name:"Citywide Graphic Tee",category:"tops",price:999,tag:"LIMITED",tone:"light",type:"top",desc:"Graphic print / boxy silhouette",stock:15},
{id:6,name:"Trackline Joggers",category:"bottoms",price:1399,tag:"",tone:"dark",type:"bottom",desc:"Tapered leg / soft-touch fabric",stock:6}];
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}},write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const money=n=>"₱"+Number(n).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2});
function products(){let p=read("ylg_products",null);if(!p){p=DEFAULT_PRODUCTS;write("ylg_products",p)}return p}
function escapeHTML(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
const login=document.getElementById("owner-login"),panel=document.getElementById("owner-panel");
let currentOrders=[];
const PHOTO_BUCKET="product-photos";
const MAX_PHOTO_BYTES=5*1024*1024;
let sharedPhotoRows=[];
async function loadSharedPhotos(){
 const {data,error}=await ylgSupabase.from("product_photos").select("product_id,image_url,storage_path");
 if(error){console.warn("Could not load shared product photos:",error.message);sharedPhotoRows=[];return;}
 sharedPhotoRows=data||[];
 const p=products();
 sharedPhotoRows.forEach(row=>{const item=p.find(x=>Number(x.id)===Number(row.product_id));if(item)item.imageUrl=row.image_url;});
 write("ylg_products",p);
}
function validatePhoto(file){
 if(!file)return "Choose an image first.";
 if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type))return "Please choose a JPG, PNG, WEBP, or GIF image.";
 if(file.size>MAX_PHOTO_BYTES)return "Please choose an image smaller than 5 MB.";
 return "";
}
async function uploadProductPhoto(productId,file){
 const problem=validatePhoto(file);if(problem)throw new Error(problem);
 const ext=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"})[file.type];
 const path=`${productId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
 const {error:uploadError}=await ylgSupabase.storage.from(PHOTO_BUCKET).upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
 if(uploadError)throw uploadError;
 const {data:{publicUrl}}=ylgSupabase.storage.from(PHOTO_BUCKET).getPublicUrl(path);
 const {error:saveError}=await ylgSupabase.from("product_photos").upsert({product_id:Number(productId),image_url:publicUrl,storage_path:path,updated_at:new Date().toISOString()},{onConflict:"product_id"});
 if(saveError)throw saveError;
 const p=products(),item=p.find(x=>Number(x.id)===Number(productId));if(item){item.imageUrl=publicUrl;write("ylg_products",p);}
 const previous=sharedPhotoRows.find(x=>Number(x.product_id)===Number(productId));
 if(previous?.storage_path&&previous.storage_path!==path){const {error:removeError}=await ylgSupabase.storage.from(PHOTO_BUCKET).remove([previous.storage_path]);if(removeError)console.warn("Old product image could not be removed:",removeError.message);}
 sharedPhotoRows=sharedPhotoRows.filter(x=>Number(x.product_id)!==Number(productId));sharedPhotoRows.push({product_id:Number(productId),image_url:publicUrl,storage_path:path});
}
async function loadOrders(){const {data,error}=await ylgSupabase.from("orders").select("id,order_number,items,total,status,created_at,customer_name,phone,email,province,city,barangay,address,delivery_notes,payment_method,payment_reference,payment_status").order("created_at",{ascending:false});if(error){console.error(error);throw error;}currentOrders=data||[];}
async function showDashboard(){login.classList.add("hidden");panel.classList.remove("hidden");try{await loadOrders();await loadSharedPhotos();renderDashboard()}catch(error){document.getElementById("order-rows").innerHTML='<tr><td colspan="9">Could not load orders. Please refresh and sign in again.</td></tr>';}}
document.getElementById("owner-login-form").addEventListener("submit",async e=>{e.preventDefault();const msg=document.getElementById("owner-login-message"),button=e.currentTarget.querySelector('button[type="submit"]');button.disabled=true;msg.textContent="Signing in...";const email=document.getElementById("owner-email").value.trim(),password=document.getElementById("owner-password").value;const {data,error}=await ylgSupabase.auth.signInWithPassword({email,password});button.disabled=false;if(error){msg.textContent="Sign-in failed. Check your email and password.";return;}if(data.user.id!=="d6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4"){await ylgSupabase.auth.signOut();msg.textContent="This account is not authorized for the YLG Owner Dashboard.";return;}msg.textContent="";await showDashboard();});
(async()=>{const {data:{session}}=await ylgSupabase.auth.getSession();if(session){if(session.user.id==="d6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4")await showDashboard();else await ylgSupabase.auth.signOut();}})();
document.getElementById("owner-logout").addEventListener("click",async()=>{await ylgSupabase.auth.signOut();currentOrders=[];panel.classList.add("hidden");login.classList.remove("hidden");document.getElementById("owner-password").value="";document.getElementById("owner-login-message").textContent="You have been logged out.";});
function renderDashboard(){const p=products(),o=currentOrders;document.getElementById("stat-revenue").textContent=money(o.reduce((s,x)=>s+Number(x.total||0),0));document.getElementById("stat-orders").textContent=o.length;document.getElementById("stat-products").textContent=p.length;document.getElementById("stat-low").textContent=p.filter(x=>Number(x.stock)<=5).length;
document.getElementById("product-rows").innerHTML=p.map(x=>`<tr><td><strong>${escapeHTML(x.name)}</strong></td><td><div class="photo-editor-cell">${x.imageUrl?`<img class="dashboard-product-thumb" src="${escapeHTML(x.imageUrl)}" alt="${escapeHTML(x.name)}">`:"<span class=\"tiny muted\">No photo yet</span>"}<input class="photo-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Choose photo for ${escapeHTML(x.name)}" data-photo-file="${x.id}"><button class="table-action" data-upload-photo="${x.id}">UPLOAD PHOTO</button></div></td><td>${escapeHTML(x.category)}</td><td>${money(x.price)}</td><td><input class="stock-input" type="number" min="0" value="${Number(x.stock)||0}" data-stock="${x.id}"></td><td><span class="stock-status ${Number(x.stock)<=5?'low':''}">${Number(x.stock)<=5?'LOW STOCK':'IN STOCK'}</span></td><td><button class="table-action" data-delete-product="${x.id}">REMOVE</button></td></tr>`).join("")||'<tr><td colspan="7">No products yet.</td></tr>';
document.getElementById("order-rows").innerHTML=o.map(x=>{const items=Array.isArray(x.items)?x.items:[];const date=x.created_at?new Date(x.created_at).toLocaleString("en-PH"):"—",address=[x.address,x.barangay,x.city,x.province].filter(Boolean).join(", "),payment=[x.payment_method||"—",x.payment_status||"",x.payment_reference?"Ref: "+x.payment_reference:""].filter(Boolean).join(" / ");return `<tr><td><strong>${escapeHTML(x.order_number)}</strong></td><td>${escapeHTML(date)}</td><td><strong>${escapeHTML(x.customer_name||"Legacy order")}</strong><br>${escapeHTML(x.phone||"")}<br>${escapeHTML(x.email||"")}</td><td>${escapeHTML(address||"No address saved")}${x.delivery_notes?`<br><small>Note: ${escapeHTML(x.delivery_notes)}</small>`:""}</td><td>${items.reduce((s,i)=>s+Number(i.qty||0),0)} item(s)<br><small>${items.map(i=>escapeHTML(i.name)+" × "+Number(i.qty)).join(", ")}</small></td><td>${money(x.total)}</td><td>${escapeHTML(payment)}</td><td><select class="order-status-select" data-order-status="${x.id}">${["Pending","Confirmed","Preparing","Shipped","Completed","Cancelled"].map(st=>`<option value="${st}" ${x.status===st?"selected":""}>${st}</option>`).join("")}</select></td><td><button class="table-action" data-complete-order="${x.id}" ${x.status==="Completed"?"disabled":""}>${x.status==="Completed"?"COMPLETED":"MARK COMPLETE"}</button></td></tr>`}).join("")||'<tr><td colspan="9">No customer orders yet.</td></tr>' }
document.getElementById("product-form").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"],button:not([type])'),p=products(),category=document.getElementById("product-category").value,file=document.getElementById("product-image").files[0],newProduct={id:Date.now(),name:document.getElementById("product-name").value.trim(),category,price:Number(document.getElementById("product-price").value),stock:Number(document.getElementById("product-stock").value),imageUrl:"",tag:"",tone:"dark",type:category==="bottoms"?"bottom":category==="accessories"?"accessory":"top",desc:"YLG streetwear"};
if(file){const issue=validatePhoto(file);if(issue){alert(issue);return;}}
p.push(newProduct);write("ylg_products",p);if(button){button.disabled=true;button.textContent="SAVING...";}
try{if(file)await uploadProductPhoto(newProduct.id,file);form.reset();renderDashboard();}catch(error){console.error("YLG product photo upload failed:",error);alert("Product was added, but its photo could not be uploaded: "+(error.message||"Please check Supabase Storage setup."));renderDashboard();}finally{if(button){button.disabled=false;button.textContent="ADD PRODUCT +";}}});
document.addEventListener("change",e=>{if(e.target.matches("[data-stock]")){const p=products(),item=p.find(x=>x.id===Number(e.target.dataset.stock));if(item){item.stock=Math.max(0,Number(e.target.value));write("ylg_products",p);renderDashboard()}}});
document.addEventListener("change",async e=>{const status=e.target.closest("[data-order-status]");if(status){status.disabled=true;const {error}=await ylgSupabase.from("orders").update({status:status.value}).eq("id",status.dataset.orderStatus);if(error){alert("Could not update order status: "+error.message);await loadOrders();}else{await loadOrders();renderDashboard();}}});
document.addEventListener("click",async e=>{const photo=e.target.closest("[data-upload-photo]");if(photo){const id=Number(photo.dataset.uploadPhoto),field=document.querySelector(`[data-photo-file="${id}"]`),file=field?.files?.[0];const issue=validatePhoto(file);if(issue){alert(issue);return;}photo.disabled=true;photo.textContent="UPLOADING...";try{await uploadProductPhoto(id,file);renderDashboard();alert("Product photo uploaded! It will now appear on the homepage and shop.");}catch(error){console.error("YLG photo upload failed:",error);alert("Photo upload failed: "+(error.message||"Check your Supabase Storage bucket and policies."));photo.disabled=false;photo.textContent="UPLOAD PHOTO";}}const del=e.target.closest("[data-delete-product]");if(del&&confirm("Remove this product from your catalog?")){write("ylg_products",products().filter(p=>p.id!==Number(del.dataset.deleteProduct)));renderDashboard()}const done=e.target.closest("[data-complete-order]");if(done){done.disabled=true;const {error}=await ylgSupabase.from("orders").update({status:"Completed"}).eq("id",done.dataset.completeOrder);if(error){alert("Could not update this order. Please try again.");done.disabled=false;return;}await loadOrders();renderDashboard()}});
// Refresh shared orders periodically while the owner dashboard is open.
setInterval(async()=>{if(!panel.classList.contains("hidden")){try{await loadOrders();renderDashboard()}catch(error){console.error(error)}}},15000);
