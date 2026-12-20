const $=s=>document.querySelector(s);
let LibRaw=null,rawReady=false;
// Memuat LibRaw tanpa top-level await agar build Vite tidak gagal.
const rawModulePromise=import('libraw-wasm').then(m=>{LibRaw=m.default||m;rawReady=true;return LibRaw;}).catch(e=>{console.warn('Modul RAW tidak tersedia:',e);rawReady=false;return null;});

document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));['sort','convert','watermark'].forEach(id=>$('#'+id).classList.toggle('hidden',id!==b.dataset.tab));});

// SORTER
const supported=f=>/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name);
let dir=null,files=[],index=0,rotations=new Map(),orientationMode='auto';
function setOrientationMode(mode){orientationMode=mode;[['auto','#orientationAuto'],['portrait','#orientationPortrait'],['landscape','#orientationLandscape']].forEach(([v,s])=>$(s).classList.toggle('active',v===mode));$('#orientationChoice').textContent=mode==='auto'?'Otomatis mengikuti ukuran foto':mode==='portrait'?'Semua hasil masuk folder Potrait':'Semua hasil masuk folder Landscape';}
$('#orientationAuto').onclick=()=>setOrientationMode('auto');$('#orientationPortrait').onclick=()=>setOrientationMode('portrait');$('#orientationLandscape').onclick=()=>setOrientationMode('landscape');
async function pickDirectory(){if(!window.showDirectoryPicker){alert('Gunakan Chrome atau Edge desktop terbaru untuk memilih folder.');return;}try{dir=await window.showDirectoryPicker({mode:'readwrite'});files=[];for await(const [name,h] of dir.entries()){if(h.kind==='file'&&supported({name}))files.push({name,handle:h});}files.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));index=0;$('#folderName').textContent=dir.name;await showPhoto();}catch(e){if(e.name!=='AbortError')alert(e.message);}}
$('#pickSort').onclick=pickDirectory;
async function currentFile(){return files[index]?files[index].handle.getFile():null;}
function dims(img,rot){return rot%180===0?[img.naturalWidth,img.naturalHeight]:[img.naturalHeight,img.naturalWidth];}
async function loadImage(file){return new Promise((resolve,reject)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);resolve(i);};i.onerror=()=>{URL.revokeObjectURL(u);reject(new Error('Foto tidak dapat dibuka.'));};i.src=u;});}
async function showPhoto(){
  const stage = $('#stage');
  $('#sortCount').textContent = files.length
    ? `${Math.min(index + 1, files.length)} / ${files.length}`
    : '0 / 0';

  if (!files.length || index >= files.length) {
    stage.classList.remove('has-photo');
    stage.style.width = '';
    stage.style.height = '';
    stage.style.aspectRatio = '';
    stage.innerHTML = '<div class="empty">Semua foto sudah selesai diproses.</div>';
    $('#fileName').textContent = 'Selesai';
    $('#orientation').textContent = 'Orientasi: —';
    $('#rotation').textContent = 'Rotasi: 0°';
    return;
  }

  try {
    const file = await currentFile();
    const img = await loadImage(file);
    const rotation = rotations.get(index) || 0;
    const [width, height] = dims(img, rotation);

    // Hitung ukuran tampilan berdasarkan rasio foto dan batas layar.
    const availableWidth = Math.max(1, stage.parentElement.clientWidth);
    const availableHeight = Math.min(window.innerHeight * 0.70, 700);
    const scale = Math.min(1, availableWidth / width, availableHeight / height);
    const displayWidth = Math.max(1, Math.round(width * scale));
    const displayHeight = Math.max(1, Math.round(height * scale));

    // Gambar ke canvas agar rotasi 90/270 derajat juga mengikuti orientasi baru.
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    if (rotation) {
      ctx.translate(width / 2, height / 2);
      ctx.rotate(rotation * Math.PI / 180);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    } else {
      ctx.drawImage(img, 0, 0, width, height);
    }

    stage.classList.add('has-photo');
    stage.style.width = displayWidth + 'px';
    stage.style.height = displayHeight + 'px';
    stage.style.aspectRatio = `${width} / ${height}`;
    stage.innerHTML = '';
    stage.appendChild(canvas);

    $('#fileName').textContent = files[index].name;
    $('#orientation').textContent = 'Orientasi: ' + (height >= width ? 'Potrait' : 'Landscape');
    $('#rotation').textContent = 'Rotasi: ' + rotation + '°';
  } catch (error) {
    stage.classList.remove('has-photo');
    stage.style.width = '';
    stage.style.height = '';
    stage.innerHTML = '<div class="empty">Foto tidak dapat ditampilkan: ' + error.message + '</div>';
  }
}
async function rotate(delta){if(!files[index])return;rotations.set(index,((rotations.get(index)||0)+delta+360)%360);await showPhoto();}
async function saveSorted(rate){if(!dir||!files[index])return;try{let f=await currentFile(),img=await loadImage(f),r=rotations.get(index)||0,[w,h]=dims(img,r);const orientation=orientationMode==='portrait'?'Potrait':orientationMode==='landscape'?'Landscape':(h>=w?'Potrait':'Landscape');let folder=await dir.getDirectoryHandle(orientation,{create:true});folder=await folder.getDirectoryHandle(rate,{create:true});let name=files[index].name,ext=name.match(/\.[^.]+$/)?.[0]||'',stem=name.slice(0,name.length-ext.length);if(r){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.translate(w/2,h/2);ctx.rotate(r*Math.PI/180);ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);f=await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('Gagal memutar foto.')),'image/jpeg',.95));name=stem+'_rotated.jpg';ext='.jpg';}let finalName=name,n=1;while(true){try{await folder.getFileHandle(finalName);finalName=stem+'_'+n+ext;n++;}catch{break;}}const out=await folder.getFileHandle(finalName,{create:true}),writable=await out.createWritable();await writable.write(f);await writable.close();index++;await showPhoto();}catch(e){alert('Gagal menyimpan foto: '+e.message);}}
async function previous(){if(index>0){index--;await showPhoto();}}
async function skip(){if(index<files.length){index++;await showPhoto();}}
document.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>saveSorted(b.dataset.rate));$('#prev').onclick=previous;$('#skip').onclick=skip;$('#rotL').onclick=()=>rotate(-90);$('#rotR').onclick=()=>rotate(90);
window.addEventListener('resize',()=>{if(files[index])showPhoto();});
document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;const key=e.key.toLowerCase();if(e.key==='1')saveSorted('bagus');if(e.key==='2')saveSorted('lumayan');if(e.key==='3')saveSorted('jelek');if(e.key==='Backspace'||e.key==='ArrowLeft'){e.preventDefault();previous();}if(e.key==='Enter'||e.key==='ArrowRight')skip();if(key==='r')rotate(90);if(key==='l')rotate(-90);if(key==='p')setOrientationMode('portrait');if(key==='h')setOrientationMode('landscape');if(key==='a')setOrientationMode('auto');});

// FILE HELPERS
function downloadBlob(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1800);}
function canvasToBlob(canvas,m,q){return new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(new Error('Format tidak dapat dibuat')),m,q));}

// CONVERTER
let convertDir=null;
const rawExts=new Set(['.cr2','.cr3','.nef','.nrw','.arw','.srf','.sr2','.dng','.raf','.orf','.rw2','.pef','.srw','.3fr','.ari','.bay','.cap','.eip','.erf','.fff','.gpr','.iiq','.k25','.kdc','.mdc','.mef','.mos','.mrw','.obm','.rwl','.x3f']);
$('#convertFiles').onchange=e=>$('#convertInfo').textContent=e.target.files.length+' file dipilih';
$('#chooseConvertFolder').onclick=async()=>{try{if(!window.showDirectoryPicker)throw new Error('Folder langsung tidak didukung browser ini.');convertDir=await window.showDirectoryPicker({mode:'readwrite',id:'marrsky-convert'});$('#convertFolderInfo').textContent=convertDir.name;}catch(e){if(e.name!=='AbortError'){convertDir=null;$('#convertFolderInfo').textContent='Mode unduh browser';}}};
async function decodeRaw(file){const Constructor=await rawModulePromise;if(!Constructor)throw new Error('Modul RAW gagal dimuat. Periksa pemasangan libraw-wasm.');const raw=new Constructor();try{await raw.open(new Uint8Array(await file.arrayBuffer()),{useCameraWb:true,outputColor:1,outputBps:8,userQual:3});const result=await raw.imageData();const width=result.width,height=result.height,data=result.data,channels=result.colors||result.channels||3,rgba=new Uint8ClampedArray(width*height*4);for(let p=0,j=0;p<width*height;p++,j+=4){rgba[j]=data[p*channels];rgba[j+1]=data[p*channels+1];rgba[j+2]=data[p*channels+2];rgba[j+3]=255;}const c=document.createElement('canvas');c.width=width;c.height=height;c.getContext('2d').putImageData(new ImageData(rgba,width,height),0,0);return c;}finally{if(raw.dispose)raw.dispose();}}
async function fileToCanvas(file){const ext='.'+file.name.split('.').pop().toLowerCase();if(rawExts.has(ext))return decodeRaw(file);const bitmap=await createImageBitmap(file);const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;c.getContext('2d').drawImage(bitmap,0,0);bitmap.close?.();return c;}
$('#convertBtn').onclick=async()=>{const fs=[...$('#convertFiles').files];if(!fs.length){alert('Pilih foto terlebih dahulu.');return;}const fmt=$('#format').value,q=Number($('#quality').value)/100,mime={jpg:'image/jpeg',png:'image/png',webp:'image/webp'}[fmt];let ok=0,fail=[];$('#convertBtn').disabled=true;try{for(let i=0;i<fs.length;i++){const f=fs[i];$('#convertStatus').textContent=`Memproses ${i+1}/${fs.length}: ${f.name}`;try{const c=await fileToCanvas(f),blob=await canvasToBlob(c,mime,q),base=f.name.replace(/\.[^.]+$/,'');let name=base+'.'+fmt;if(convertDir){let out=name,n=1;while(true){try{await convertDir.getFileHandle(out);out=base+'_'+n+'.'+fmt;n++;}catch{break;}}const h=await convertDir.getFileHandle(out,{create:true}),w=await h.createWritable();await w.write(blob);await w.close();}else downloadBlob(blob,name);ok++;}catch(e){fail.push(f.name+': '+e.message);}}}finally{$('#convertBtn').disabled=false;}$('#convertStatus').textContent=`Selesai: ${ok} berhasil, ${fail.length} gagal.`+(convertDir?' Tersimpan di folder pilihan.':' Hasil masuk unduhan browser.');if(fail.length)alert('File gagal:\n'+fail.slice(0,8).join('\n'));};

// WATERMARK
let wmFiles=[],wmDir=null,previewURL=null;
$('#wmFiles').onchange=e=>{wmFiles=[...e.target.files];$('#wmInfo').textContent=wmFiles.length+' foto dipilih';updateWmPreview();};
$('#wmType').onchange=()=>{$('#wmTextWrap').classList.toggle('hidden',$('#wmType').value!=='text');$('#wmImageWrap').classList.toggle('hidden',$('#wmType').value!=='image');updateWmPreview();};
['wmText','wmSize','wmOpacity','wmPosition','wmColor','wmImage'].forEach(id=>$('#'+id).addEventListener('input',updateWmPreview));
async function paintWatermark(file){const img=await loadImage(file),c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(img,0,0);const pos=$('#wmPosition').value,size=Number($('#wmSize').value)/100,alpha=Number($('#wmOpacity').value)/100,short=Math.min(c.width,c.height),pad=short*.015,cx=c.width/2,cy=c.height/2;x.globalAlpha=alpha;if($('#wmType').value==='text'){const fs=Math.max(12,short*size);x.font=`600 ${fs}px Arial`;x.fillStyle=$('#wmColor').value;x.textAlign='center';x.textBaseline='middle';const tw=x.measureText($('#wmText').value).width;let xx=cx,yy=cy;if(pos==='top')yy=pad+fs/2;if(pos==='bottom')yy=c.height-pad-fs/2;if(pos==='left')xx=pad+tw/2;if(pos==='right')xx=c.width-pad-tw/2;x.fillText($('#wmText').value,xx,yy);}else{const wf=$('#wmImage').files[0];if(wf){const wi=await loadImage(wf),scale=Math.min(c.width*size/wi.width,c.height*.72/wi.height),ww=wi.width*scale,hh=wi.height*scale;let xx=cx-ww/2,yy=cy-hh/2;if(pos==='top')yy=pad;if(pos==='bottom')yy=c.height-hh-pad;if(pos==='left'){xx=pad;yy=cy-hh/2;}if(pos==='right'){xx=c.width-ww-pad;yy=cy-hh/2;}x.drawImage(wi,xx,yy,ww,hh);}}x.globalAlpha=1;return c;}
async function updateWmPreview(){if(!wmFiles.length)return;try{const c=await paintWatermark(wmFiles[0]),b=await canvasToBlob(c,'image/png');if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(b);$('#wmPreview').src=previewURL;$('#wmPreview').classList.remove('hidden');$('#wmEmpty').classList.add('hidden');}catch(e){console.warn('Preview watermark:',e);}}
$('#chooseWmFolder').onclick=async()=>{try{if(!window.showDirectoryPicker)throw new Error('Folder picker tidak tersedia.');wmDir=await window.showDirectoryPicker({mode:'readwrite',id:'marrsky-watermark'});$('#wmFolderInfo').textContent=wmDir.name;}catch(e){if(e.name!=='AbortError'){wmDir=null;$('#wmFolderInfo').textContent='Mode unduh browser';}}};
$('#applyWm').onclick=async()=>{if(!wmFiles.length){alert('Pilih foto terlebih dahulu.');return;}if($('#wmType').value==='image'&&!$('#wmImage').files[0]){alert('Pilih gambar watermark.');return;}let done=0,failed=0;$('#applyWm').disabled=true;try{for(const f of wmFiles){try{const c=await paintWatermark(f),b=await canvasToBlob(c,'image/png'),base=f.name.replace(/\.[^.]+$/,'')+'_watermark',name=base+'.png';if(wmDir){let out=name,n=1;while(true){try{await wmDir.getFileHandle(out);out=base+'_'+n+'.png';n++;}catch{break;}}const h=await wmDir.getFileHandle(out,{create:true}),w=await h.createWritable();await w.write(b);await w.close();}else downloadBlob(b,name);done++;}catch(e){failed++;}}}finally{$('#applyWm').disabled=false;}$('#wmStatus').textContent=`Selesai: ${done}/${wmFiles.length} foto. ${failed} gagal.`;};