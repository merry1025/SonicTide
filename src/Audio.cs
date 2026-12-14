using System;
using System.Threading;
using System.Runtime.InteropServices;
using System.Globalization;

// Windows Core Audio, shared mode only. No PCM is written to disk or sent to the UI.
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator {}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDevices {
    void Enumerate(int flow,uint mask,out IntPtr list);
    void Default(int flow,int role,out IDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDevice {
    void Activate(ref Guid id,uint ctx,IntPtr p,[MarshalAs(UnmanagedType.Interface)]out IClient client);
    void Store(int mode,out IntPtr store);
    void Id([MarshalAs(UnmanagedType.LPWStr)]out string id);
}
[ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IClient {
    void Init(int mode,uint flags,long duration,long period,IntPtr format,IntPtr session);
    void BufferSize(out uint size);
    void Latency(out long delay);
    void Padding(out uint padding);
    void Supported(int mode,IntPtr f,out IntPtr closest);
    void Format(out IntPtr f);
    void Period(out long normal,out long min);
    void Start();
    void Stop();
    void Reset();
    void Event(IntPtr e);
    void Service(ref Guid id,[MarshalAs(UnmanagedType.Interface)]out ICapture capture);
}
[ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ICapture {
    void Get(out IntPtr data,out uint frames,out uint flags,IntPtr pos,IntPtr time);
    void Release(uint frames);
    void Next(out uint count);
}

class Spectrum {
    const int N=4096, Bands=96;
    readonly double[] ring=new double[N],re=new double[N],im=new double[N],win=new double[N],
        cos=new double[N/2],sin=new double[N/2];
    readonly int[] reverse=new int[N],band=new int[N/2];
    readonly byte[] result=new byte[Bands];
    int cursor;
    public Spectrum(int rate) {
        for(int i=0;i<N;i++){
            win[i]=.5-.5*Math.Cos(2*Math.PI*i/N);
            reverse[i]=(reverse[i>>1]>>1)|((i&1)*(N>>1));
            if(i>=N/2)continue;
            cos[i]=Math.Cos(-Math.PI*2*i/N);
            sin[i]=Math.Sin(-Math.PI*2*i/N);
            double f=(double)rate*i/N;
            band[i]=(f<20||f>=18000)?-1:(int)(Bands*Math.Log(f/20)/Math.Log(900));
        }
    }
    public void Push(double x){ ring[cursor++ & (N-1)]=x; }
    public byte[] Analyze() {
        for(int i=0;i<N;i++){
            re[reverse[i]]=ring[(cursor+i)&(N-1)]*win[i]; im[i]=0;
        }
        for(int half=1;half<N;half*=2){
            int step=N/(2*half);
            for(int k=0;k<N;k+=half*2)for(int j=0;j<half;j++){
                int p=k+j,q=p+half,t=j*step;
                double a=re[q]*cos[t]-im[q]*sin[t], b=re[q]*sin[t]+im[q]*cos[t];
                re[q]=re[p]-a; im[q]=im[p]-b; re[p]+=a; im[p]+=b;
            }
        }
        Array.Clear(result,0,Bands);
        for(int i=1;i<N/2;i++){
            int k=band[i]; if(k<0)continue;
            double power=(re[i]*re[i]+im[i]*im[i])*16/(N*N);
            double db=10*Math.Log10(power+1e-12);
            int value=(int)Math.Min(255,255*(db+78)/72);
            if(value>result[k]) result[k]=(byte)value;
        }
        return result;
    }
}
class Audio : IDisposable {
    volatile bool stopped;
    public volatile string Frame;
    readonly bool mic;
    public Audio(bool input){mic=input;}
    public void Open(){new Thread(Run){IsBackground=true,Name="WASAPI spectrum"}.Start();}
    public void Dispose(){stopped=true;}
    static void Free(object obj){if(obj!=null)Marshal.ReleaseComObject(obj);}
    void Run(){
        while(!stopped){
            try{ Read(false); }
            catch(Exception ex){
                Frame="error:"+Marshal.GetHRForException(ex).ToString("X8");
                for(int j=0;j<30 && !stopped;j++)Thread.Sleep(100);
            }
        }
    }
    public unsafe string Read(bool formatOnly){
        IDevices devices=null; IDevice dev=null; IClient client=null; ICapture capture=null;
        IntPtr fmt=IntPtr.Zero; bool started=false;
        try{
            devices=(IDevices)new Enumerator();
            devices.Default(mic?1:0,0,out dev);
            string id;dev.Id(out id);
            Guid iid=typeof(IClient).GUID;
            dev.Activate(ref iid,23,IntPtr.Zero,out client);
            client.Format(out fmt);
            int channels=Marshal.ReadInt16(fmt,2),rate=Marshal.ReadInt32(fmt,4),stride=Marshal.ReadInt16(fmt,12);
            int bits=Marshal.ReadInt16(fmt,14),tag=(ushort)Marshal.ReadInt16(fmt);
            if(tag==65534)tag=Marshal.ReadInt32(fmt,24);
            if(!((tag==3&&bits==32)||(tag==1&&(bits==16||bits==24||bits==32)))||channels<1||stride<channels*bits/8)
                throw new NotSupportedException("Unsupported audio format");
            string info=String.Format("{0}Hz {1}ch {2}bit tag={3}",rate,channels,bits,tag);
            if(formatOnly)return info;
            client.Init(0,mic?0u:0x20000u,1000000,0,fmt,IntPtr.Zero);
            iid=typeof(ICapture).GUID;client.Service(ref iid,out capture);
            Spectrum fft=new Spectrum(rate);
            client.Start();started=true;
            var clock=System.Diagnostics.Stopwatch.StartNew();
            long last=-25, packet=0, check=0;
            while(!stopped){
                uint count;
                capture.Next(out count);
                while(count!=0 && !stopped){
                    IntPtr data;uint frames,flags;
                    capture.Get(out data,out frames,out flags,IntPtr.Zero,IntPtr.Zero);
                    try{
                        packet=clock.ElapsedMilliseconds;
                        for(int i=0;i<frames;i++){
                            double sample=0;
                            if((flags&2)==0 && data!=IntPtr.Zero){
                                byte* p=(byte*)data+i*stride;
                                for(int c=0;c<channels;c++,p+=bits/8){
                                    double v=tag==3?*(float*)p:bits==16?*(short*)p/32768.0:
                                        bits==24?((p[0]<<8)|(p[1]<<16)|(p[2]<<24))/2147483648.0:*(int*)p/2147483648.0;
                                    sample+=v;
                                }
                            }
                            fft.Push(sample/channels);
                        }
                    }finally{capture.Release(frames);}
                    capture.Next(out count);
                }
                long now=clock.ElapsedMilliseconds;
                if(now-last>=20){
                    if(now-packet>50)for(int k=0;k<Math.Min(rate,(now-last)*rate/1000);k++)fft.Push(0);
                    Frame="fft:"+rate.ToString(CultureInfo.InvariantCulture)+":"+Convert.ToBase64String(fft.Analyze());
                    last=now;
                }
                if(now-check>1600){
                    IDevice current=null;
                    try{devices.Default(mic?1:0,0,out current);string next;current.Id(out next);if(next!=id)break;}
                    finally{Free(current);}
                    check=now;
                }
                Thread.Sleep(6);
            }
            return info;
        }finally{
            if(started)try{client.Stop();}catch(COMException){}
            if(fmt!=IntPtr.Zero)Marshal.FreeCoTaskMem(fmt);
            Free(capture); Free(client); Free(dev); Free(devices);
        }
    }
}
