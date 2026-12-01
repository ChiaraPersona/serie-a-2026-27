'use strict';
const personalMain=()=>'<main id="personal-app" tabindex="-1"><p class="muted" role="status">Caricamento delle formazioni…</p><noscript>Attiva JavaScript per utilizzare le formazioni personali.</noscript></main>';
const menuScript='<script>document.querySelector(".menu-button")?.addEventListener("click",e=>{const n=document.getElementById("site-nav"),open=e.currentTarget.getAttribute("aria-expanded")==="true";e.currentTarget.setAttribute("aria-expanded",String(!open));n.classList.toggle("open",!open)});</script>';
const personalScripts=()=>menuScript+'<script src="js/personal-page.js?v=20261201-panel-v2" defer></script>';
module.exports={personalMain,menuScript,personalScripts};
