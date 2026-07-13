// =====================================
// CASHIER.JS
// WARUNGAN POS
// =====================================

import { db } from "./firebase.js";

import {
collection,
getDocs,
getDoc,
doc,
updateDoc,
addDoc,
serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
rupiah,
generateInvoice,
calculateTotal,
showMessage
} from "./utils.js";

import { refreshDashboard } from "./dashboard.js";
import { refreshProduct } from "./product.js";

const productRef = collection(db,"products");
const transactionRef = collection(db,"transactions");

let cart=[];

// =====================================
// INIT
// =====================================

export async function initCashier(){

bindEvents();

await loadProducts();

renderCart();

}

// =====================================
// EVENT
// =====================================

function bindEvents(){

const search=document.getElementById("searchCashier");

if(search){

search.addEventListener("keyup",filterProducts);

}

const pay=document.getElementById("payBtn");

if(pay){

pay.addEventListener("click",checkout);

}

const cancel=document.getElementById("cancelBtn");

if(cancel){

cancel.addEventListener("click",clearCart);

}

}

// =====================================
// LOAD PRODUK
// =====================================

async function loadProducts(){

const list=document.getElementById("productList");

if(!list) return;

list.innerHTML="";

const snapshot=await getDocs(productRef);

if(snapshot.empty){

list.innerHTML=`
<div class="col-12">
<div class="empty-data">
Belum ada produk.
</div>
</div>
`;

return;

}

snapshot.forEach(item=>{

const p=item.data();

const card=document.createElement("div");

card.className="col-md-4";

card.innerHTML=`

<div class="card">

<div class="card-body">

<h5>${p.nama}</h5>

<p>${p.kategori || "-"}</p>

<h4>${rupiah(p.harga)}</h4>

<small>Stok : ${p.stok}</small>

<button
class="btn btn-primary w-100 mt-3 addCart">

Tambah

</button>

</div>

</div>

`;

card.querySelector(".addCart").addEventListener("click",()=>{

addToCart(item.id);

});

list.appendChild(card);

});

}

// =====================================
// FILTER
// =====================================

function filterProducts(){

const key=this.value.toLowerCase();

document.querySelectorAll("#productList .col-md-4").forEach(card=>{

card.style.display=

card.innerText.toLowerCase().includes(key)

? ""

: "none";

});

}

// =====================================
// TAMBAH KERANJANG
// =====================================

async function addToCart(id){

const snap=await getDoc(doc(db,"products",id));

if(!snap.exists()) return;

const data=snap.data();

if(data.stok<=0){

showMessage("Stok habis.");

return;

}

const index=cart.findIndex(i=>i.id===id);

if(index>=0){

if(cart[index].qty<data.stok){

cart[index].qty++;

}

}else{

cart.push({

id,

nama:data.nama,

harga:data.harga,

stok:data.stok,

qty:1

});

}

renderCart();

}
// =====================================
// RENDER KERANJANG
// =====================================

function renderCart(){

const cartList=document.getElementById("cartList");
const totalText=document.getElementById("cartTotal");

if(!cartList) return;

cartList.innerHTML="";

if(cart.length===0){

cartList.innerHTML=`
<div class="empty-data">
Keranjang masih kosong.
</div>
`;

if(totalText){

totalText.textContent=rupiah(0);

}

return;

}

cart.forEach((item,index)=>{

const div=document.createElement("div");

div.className="cart-item";

div.innerHTML=`

<div>

<strong>${item.nama}</strong>

<div>${rupiah(item.harga)}</div>

</div>

<div class="d-flex align-items-center">

<button
class="btn btn-sm btn-secondary minusBtn">

−

</button>

<span>${item.qty}</span>

<button
class="btn btn-sm btn-secondary plusBtn">

+

</button>

<button
class="btn btn-sm btn-danger removeBtn">

×

</button>

</div>

`;

div.querySelector(".plusBtn").addEventListener("click",()=>{

increaseQty(index);

});

div.querySelector(".minusBtn").addEventListener("click",()=>{

decreaseQty(index);

});

div.querySelector(".removeBtn").addEventListener("click",()=>{

removeItem(index);

});

cartList.appendChild(div);

});

if(totalText){

totalText.textContent=rupiah(calculateTotal(cart));

}

}

// =====================================
// TAMBAH QTY
// =====================================

function increaseQty(index){

if(cart[index].qty>=cart[index].stok){

showMessage("Stok tidak mencukupi.");

return;

}

cart[index].qty++;

renderCart();

}

// =====================================
// KURANG QTY
// =====================================

function decreaseQty(index){

cart[index].qty--;

if(cart[index].qty<=0){

cart.splice(index,1);

}

renderCart();

}

// =====================================
// HAPUS ITEM
// =====================================

function removeItem(index){

cart.splice(index,1);

renderCart();

}

// =====================================
// KOSONGKAN KERANJANG
// =====================================

function clearCart(){

cart=[];

const customer=document.getElementById("customerName");

if(customer){

customer.value="";

}

const method=document.getElementById("paymentMethod");

if(method){

method.selectedIndex=0;

}

renderCart();

}
// =====================================
// CHECKOUT
// =====================================

async function checkout(){

if(cart.length===0){

showMessage("Keranjang masih kosong.");

return;

}

const customer=
document.getElementById("customerName").value.trim() || "Umum";

const method=
document.getElementById("paymentMethod").value;

const invoice=generateInvoice();

const total=calculateTotal(cart);

try{

// =====================
// VALIDASI STOK
// =====================

for(const item of cart){

const ref=doc(db,"products",item.id);

const snap=await getDoc(ref);

if(!snap.exists()){

showMessage(item.nama+" tidak ditemukan.");

return;

}

const data=snap.data();

if(data.stok<item.qty){

showMessage("Stok "+data.nama+" tidak mencukupi.");

await loadProducts();

return;

}

}

// =====================
// SIMPAN TRANSAKSI
// =====================

await addDoc(transactionRef,{

invoice,

pembeli:customer,

metode:method,

items:cart.map(item=>({

id:item.id,

nama:item.nama,

harga:item.harga,

qty:item.qty,

subtotal:item.harga*item.qty

})),

subtotal:total,

total:total,

createdAt:serverTimestamp()

});

// =====================
// UPDATE STOK
// =====================

for(const item of cart){

const ref=doc(db,"products",item.id);

const snap=await getDoc(ref);

const data=snap.data();

await updateDoc(ref,{

stok:data.stok-item.qty,

terjual:(data.terjual||0)+item.qty

});

}

// =====================
// REFRESH
// =====================

await refreshProduct();

await refreshDashboard();

await loadProducts();

clearCart();

showMessage("Transaksi berhasil disimpan.");

}catch(err){

console.error(err);

showMessage("Transaksi gagal : "+err.message);

}

}

// =====================================
// REFRESH KASIR
// =====================================

export async function refreshCashier(){

await loadProducts();

renderCart();

}