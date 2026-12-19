import base64, json, urllib.request, statistics
E="http://127.0.0.1:8099/api/step"
KEY={
 "1348790164 FR0 QC Video.AVI":("check_alignment","QC bench, technician holding a finished pair over the tray"),
 "1349856518 QC Video.mp4":("verify_lens_power","close-up of a lens and frame under the bench lamp"),
 "1348319226 FR0 QC Video.AVI":("inspect_frame","bench with monitor and frame boxes, frame being handled"),
 "1349397936 Fitting Video.AVI":("edge_lens","fitting bench, frame held over a printed lens layout"),
 "1349561695 Fitting Video.AVI":("fit_lens","fitting bench, lens trays open, hands working at the rim"),
 "SNXS1270000003361851 Fitting Video.AVI":("tighten_fixings","fitting bench, tools and a job card, frame being worked"),
}
import subprocess, os
rows=[]
for name,(expect,note) in KEY.items():
    dur=int(float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"/downloads/{name}"],capture_output=True,text=True).stdout.strip() or 30))
    for pct in (40,70):
        t=dur*pct//100
        out=f"/tmp/rf_{abs(hash(name))}_{pct}.jpg"
        subprocess.run(["ffmpeg","-v","error","-ss",str(t),"-i",f"/downloads/{name}","-frames:v","1","-vf","scale=720:-1","-y",out],capture_output=True)
        b64=base64.b64encode(open(out,'rb').read()).decode()
        body={"mode":"factory","image":{"data":b64,"mime":"image/jpeg"},"history":[]}
        r=urllib.request.Request(E,data=json.dumps(body).encode(),headers={'content-type':'application/json'})
        o=json.loads(urllib.request.urlopen(r,timeout=60).read())
        rows.append({"clip":name,"expect":expect,"got":(o.get('next') or {}).get('step'),"completed":o.get('completed_step'),
                     "status":o.get('status'),"latency":o.get('latency_ms'),"wrong":(o.get('wrong') or {}).get('detected'),
                     "guard":o.get('guard')})
hits=sum(1 for x in rows if x['got']==x['expect'])
lat=[x['latency'] or 0 for x in rows]
print(json.dumps({"clips":len(KEY),"ticks":len(rows),"M1":round(hits/len(rows),3),"M4_p50":round(statistics.median(lat),0),
                  "M4_p95":round(sorted(lat)[-1],0),"rows":rows},indent=1))
