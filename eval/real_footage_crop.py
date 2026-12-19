import base64, json, subprocess, statistics, urllib.request
E="http://127.0.0.1:8099/api/step"
KEY={"1348790164 FR0 QC Video.AVI":"check_alignment","1349856518 QC Video.mp4":"verify_lens_power",
 "1348319226 FR0 QC Video.AVI":"inspect_frame","1349397936 Fitting Video.AVI":"edge_lens",
 "1349561695 Fitting Video.AVI":"fit_lens","SNXS1270000003361851 Fitting Video.AVI":"tighten_fixings"}
rows=[]
for name,expect in KEY.items():
    dur=int(float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"/downloads/{name}"],capture_output=True,text=True).stdout.strip() or 30))
    for pct in (40,70):
        t=dur*pct//100; out=f"/tmp/cr_{abs(hash(name))}_{pct}.jpg"
        # crop the bench region: lower centre, then upscale 4x-ish
        subprocess.run(["ffmpeg","-v","error","-ss",str(t),"-i",f"/downloads/{name}","-frames:v","1",
                        "-vf","crop=iw*0.7:ih*0.55:iw*0.15:ih*0.42,scale=900:-1","-y",out],capture_output=True)
        b64=base64.b64encode(open(out,'rb').read()).decode()
        body={"mode":"factory","image":{"data":b64,"mime":"image/jpeg"},"history":[]}
        r=urllib.request.Request(E,data=json.dumps(body).encode(),headers={'content-type':'application/json'})
        o=json.loads(urllib.request.urlopen(r,timeout=90).read())
        rows.append({"clip":name,"expect":expect,"got":(o.get('next') or {}).get('step'),"completed":o.get('completed_step'),"latency":o.get('latency_ms'),"status":o.get('status')})
hits=sum(1 for x in rows if x['got']==x['expect']); lat=[x['latency'] or 0 for x in rows]
print(json.dumps({"clips":len(KEY),"ticks":len(rows),"M1":round(hits/len(rows),3),"M4_p50":round(statistics.median(lat)),"rows":rows},indent=1))
