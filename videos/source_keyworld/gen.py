import sys,json,base64,subprocess,os,tempfile
# gen.py name size bg quality prompt refs...
def gen(name,size,bg,q,prompt,refs,model="gpt-image-2.6-sunburst"):
    out=f"img/{name}.png"
    if os.path.exists(out): return name+" exists"
    cmd=["curl","-sS","--max-time","400","https://api.openai.com/v1/images/edits" if refs else "https://api.openai.com/v1/images/generations"]
    f=dict(model=model,prompt=prompt,size=size,quality=q,background=bg,output_format="png")
    for k,v in f.items(): cmd+=["--form-string",f"{k}={v}"]
    for r in refs: cmd+=["-F",f"image[]=@{r}"]
    if not refs: cmd=cmd[:5]+["-H","content-type: application/json","-d",json.dumps(f)]
    for t in range(2):
        r=subprocess.run(cmd,capture_output=True,text=True)
        try:
            j=json.loads(r.stdout)
            if "data" in j:
                open(out,"wb").write(base64.b64decode(j["data"][0]["b64_json"])); return name+" ok "+json.dumps(j.get("usage",{}).get("output_tokens"))
            err=j
        except Exception as e: err=r.stdout[:300]+r.stderr[:300]
    return name+" FAIL "+str(err)[:400]
if __name__=="__main__":
    a=sys.argv; print(gen(a[1],a[2],a[3],a[4],a[5],a[6:]))
