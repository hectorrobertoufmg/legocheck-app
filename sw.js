const CACHE = "legocheck-v3-e09191f2aadd4ee3baf5dca325cb93dd";
const FILES = ["./", "./index.html", "./style.css", "./catalog.js", "./app.js", "./jspdf.min.js", "./manifest.json", "./icon-192.png", "./icon-512.png", "./images/6117940.png", "./images/6132408.png", "./images/6102828.png", "./images/6132409.png", "./images/4517986.png", "./images/6138494.png", "./images/4612621.png", "./images/6116514.png", "./images/6092674.png", "./images/4653970.png", "./images/6036238.png", "./images/4625629.png", "./images/300326.png", "./images/6100027.png", "./images/6024286.png", "./images/4121966.png", "./images/4537925.png", "./images/6136455.png", "./images/6131583.png", "./images/6138622.png", "./images/4515374.png", "./images/4537928.png", "./images/6097093.png", "./images/6032418.png", "./images/6139693.png", "./images/6132372.png", "./images/6132373.png", "./images/6132375.png", "./images/6132377.png", "./images/6132379.png", "./images/4144024.png", "./images/6097397.png", "./images/6097392.png", "./images/4649741.png", "./images/4211481.png", "./images/302301.png", "./images/371001.png", "./images/366601.png", "./images/4514842.png", "./images/428226.png", "./images/6097400.png", "./images/6133917.png", "./images/4512360.png", "./images/4118981.png", "./images/6097773.png", "./images/4239601.png", "./images/4211622.png", "./images/4666579.png", "./images/4121715.png", "./images/6071608.png", "./images/4558952.png", "./images/4210935.png", "./images/4211364.png", "./images/4497253.png", "./images/6092732.png", "./images/6045980.png", "./images/4211419.png", "./images/4239891.png", "./images/6123991.png", "./images/4516456.png", "./images/4142824.png", "./images/4250465.png", "./images/6093977.png", "./images/6105957.png", "./images/4178398.png", "./images/6096296.png", "./images/4198367.png", "./images/4211510.png", "./images/6028041.png", "./images/6133119.png", "./images/6012451.png", "./images/4177431.png", "./images/4544151.png", "./images/6031962.png", "./images/4544143.png", "./images/6089119.png", "./images/4211815.png", "./images/370626.png", "./images/373726.png", "./images/4142865.png", "./images/6083620.png", "./images/4211805.png", "./images/6092256.png", "./images/4619323.png", "./images/4506553.png", "./images/SEM-CODIGO-01.png", "./images/6138624.png", "./images/6000020.png", "./images/4278359.png", "./images/6055313.png", "./images/6060734.png", "./images/3006848.png", "./images/3006844.png", "./images/3006841.png", "./images/4143562.png", "./images/6050929.png", "./images/6029156.png", "./images/73737.png", "./images/614126.png", "./images/6109223.png", "./images/6109228.png", "./images/6127110.png", "./images/6096146.png", "./images/4654448.png"];

self.addEventListener("install",event=>{
    event.waitUntil(
        caches.open(CACHE)
            .then(cache=>cache.addAll(
                FILES.map(url=>new Request(url,{cache:"reload"}))
            ))
            .then(()=>self.skipWaiting())
    );
});

self.addEventListener("activate",event=>{
    event.waitUntil(
        caches.keys()
            .then(keys=>Promise.all(
                keys.filter(k=>
                    k.startsWith("legocheck-") && k!==CACHE
                ).map(k=>caches.delete(k))
            ))
            .then(()=>self.clients.claim())
    );
});

self.addEventListener("fetch",event=>{
    if(event.request.method!=="GET") return;
    if(new URL(event.request.url).origin!==self.location.origin) return;

    event.respondWith((async()=>{
        const cache = await caches.open(CACHE);

        if(event.request.mode==="navigate") {
            const page = await cache.match("./index.html");
            if(page) return page;
        }

        const cached = await cache.match(
            event.request,{ignoreSearch:true}
        );

        return cached || fetch(event.request);
    })());
});