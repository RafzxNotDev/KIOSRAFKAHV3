// =====================================
// PRODUCT.JS
// =====================================

import { db } from "./firebase.js";

import {
collection,
addDoc,
getDocs,
getDoc,
updateDoc,
deleteDoc,
doc,
serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
showMessage,
confirmAction,
rupiah,
isEmpty
} from "./utils.js";

import { refreshDashboard } from "./dashboard.js";

const productRef = collection(db, "products");

let productModal;
let editingId = null;

// =====================================
// INIT
// =====================================

export async function initProduct(){

const modal=document.getElementById("productModal");

if(modal){

productModal=new bootstrap.Modal(modal);

}

bindEvents();

await loadProducts();

}

// =====================================
// EVENT
// =====================================

function bindEvents(){

const save=document.getElementById("saveProduct");

if(save){

save.addEventListener("click",saveProduct);

}

const search=document.getElementById("searchProduct");

if(search){

search.addEventListener("keyup",searchProduct);

}

}

// =====================================
// SIMPAN
// =====================================

async function saveProduct(){

const nama=document.getElementById("productName").value.trim();

const kategori=document.getElementById("productCategory").value.trim();

const barcode=document.getElementById("productBarcode").value.trim();

const harga=Number(document.getElementById("productSellPrice").value);

const stok=Number(document.getElementById("productStock").value);

if(isEmpty(nama)){

showMessage("Nama produk wajib diisi");

return;

}

if(harga<=0){

showMessage("Harga tidak valid");

return;

}

if(stok<0){

showMessage("Stok tidak valid");

return;

}

const data={

nama,

kategori,

barcode,

harga,

stok,

updatedAt:serverTimestamp()

};

try{

if(editingId){

await updateDoc(doc(db,"products",editingId),data);

showMessage("Produk berhasil diperbarui");

}else{

await addDoc(productRef,{

...data,

terjual:0,

createdAt:serverTimestamp()

});

showMessage("Produk berhasil ditambahkan");

}

clearForm();

productModal.hide();

await loadProducts();

await refreshDashboard();

editingId=null;

}catch(err){

console.error(err);

showMessage(err.message);

}

}

// =====================================
// EDIT
// =====================================

async function editProduct(id){

const snap=await getDoc(doc(db,"products",id));

if(!snap.exists()) return;

const p=snap.data();

editingId=id;

document.getElementById("productModalTitle").textContent="Edit Produk";

document.getElementById("productName").value=p.nama;

document.getElementById("productCategory").value=p.kategori;

document.getElementById("productBarcode").value=p.barcode;

document.getElementById("productSellPrice").value=p.harga;

document.getElementById("productStock").value=p.stok;

productModal.show();

}

// =====================================
// SEARCH
// =====================================

function searchProduct(){

const key=this.value.toLowerCase();

document.querySelectorAll("#productTable tr").forEach(row=>{

row.style.display=row.innerText.toLowerCase().includes(key)?"":"none";

});

}
// =====================================
// LOAD PRODUK
// =====================================

async function loadProducts() {

const tbody = document.getElementById("productTable");

if (!tbody) return;

tbody.innerHTML = "";

try {

const snapshot = await getDocs(productRef);

if (snapshot.empty) {

tbody.innerHTML = `
<tr>
<td colspan="6" class="text-center">
Belum ada produk.
</td>
</tr>
`;

return;

}

snapshot.forEach((item) => {

renderProduct(item.id, item.data());

});

bindTableEvents();

} catch (err) {

console.error(err);

showMessage("Gagal memuat produk.");

}

}

// =====================================
// RENDER PRODUK
// =====================================

function renderProduct(id, data) {

const tbody = document.getElementById("productTable");

const tr = document.createElement("tr");

tr.dataset.id = id;

tr.innerHTML = `

<td>${data.nama}</td>

<td>${data.kategori || "-"}</td>

<td>${data.barcode || "-"}</td>

<td>${rupiah(data.harga)}</td>

<td>${data.stok}</td>

<td>

<button
class="btn btn-warning btn-sm edit-btn">

Edit

</button>

<button
class="btn btn-danger btn-sm delete-btn">

Hapus

</button>

</td>

`;

tbody.appendChild(tr);

}

// =====================================
// EVENT TABEL
// =====================================

function bindTableEvents() {

document.querySelectorAll(".edit-btn").forEach((btn) => {

btn.addEventListener("click", async (e) => {

const id = e.target.closest("tr").dataset.id;

await editProduct(id);

});

});

document.querySelectorAll(".delete-btn").forEach((btn) => {

btn.addEventListener("click", async (e) => {

const id = e.target.closest("tr").dataset.id;

await deleteProduct(id);

});

});

}

// =====================================
// HAPUS
// =====================================

async function deleteProduct(id) {

const ok = confirmAction("Hapus produk ini?");

if (!ok) return;

try {

await deleteDoc(doc(db, "products", id));

showMessage("Produk berhasil dihapus.");

await loadProducts();

await refreshDashboard();

} catch (err) {

console.error(err);

showMessage("Gagal menghapus produk.");

}

}

// =====================================
// CLEAR FORM
// =====================================

function clearForm() {

editingId = null;

document.getElementById("productModalTitle").textContent = "Tambah Produk";

document.getElementById("productName").value = "";

document.getElementById("productCategory").value = "";

document.getElementById("productBarcode").value = "";

document.getElementById("productSellPrice").value = "";

document.getElementById("productStock").value = "";

}

// =====================================
// REFRESH
// =====================================

export async function refreshProduct() {

await loadProducts();

}