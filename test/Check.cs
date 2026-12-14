using System;
using System.Threading;
class Check{
 static void Main(){
   foreach(int rate in new int[]{44100,48000,96000}){
     foreach(int f in new int[]{60,440,1600,8000}){
       Spectrum s=new Spectrum(rate);
       for(int j=0;j<4096;j++)s.Push(.4*Math.Sin(2*Math.PI*j*f/rate));
       byte[] output=s.Analyze();int k=0;
       for(int i=1;i<96;i++)if(output[i]>output[k])k=i;
       Console.WriteLine("{0} Hz / tone {1} Hz -> band {2}, peak {3}",rate,f,k,output[k]);
       if(Math.Abs(k-(int)(96*Math.Log(f/20.0)/Math.Log(900)))> (f<100?3:1)||output[k]<220)throw new Exception("FFT failed");
       for(int j=0;j<4096;j++)s.Push(0);
       if(Array.Exists(s.Analyze(),x=>x!=0))throw new Exception("silence failed");
     }
   }
   foreach(bool mic in new[]{false,true}){
     using(var a=new Audio(mic)){
       try{
         Console.WriteLine((mic?"Mic ":"Loopback ")+a.Read(true));
         if(!mic){
           a.Open();Thread.Sleep(600);
           Console.WriteLine(a.Frame==null?"no frame":a.Frame.Split(':')[0]+":"+a.Frame.Split(':')[1]);
         }
       }catch(Exception e){Console.WriteLine(e);}
     }
   }
 }
}
