using System;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
#if QA
using System.Threading.Tasks;
#endif
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

class Tide : Form {
    readonly WebView2 browser=new WebView2();
    readonly Label splash=new Label { Text="声 潮     /     S O N I C   T I D E    3.3\n\n正在准备三维场景…",
        TextAlign=ContentAlignment.MiddleCenter, ForeColor=Color.FromArgb(188,232,248),
        BackColor=Color.FromArgb(6,13,23), Dock=DockStyle.Fill, Font=new Font("Microsoft YaHei UI",13) };
    readonly Timer tick=new Timer{Interval=16};
    Audio audio;
    string sent;
    FormWindowState old;
    Rectangle normal;
    bool full;
    string test;
    static bool Valid(string s){return Regex.IsMatch(s,@"^[0-3],(100|[0-9]{1,2}),[01],(100|[0-9]{1,2}),(200|1[0-9]{2}|[2-9][0-9]),[0-3],[0-3],[0-2]$");}
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);

    static string Resource(string name){
        using(var r=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream(name)))return r.ReadToEnd();
    }
    Tide(string qa){
        test=qa;
        Text="声潮   ·   SONIC TIDE  3.3";
        BackColor=Color.FromArgb(6,13,23);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        var area=Screen.PrimaryScreen.WorkingArea;
        ClientSize=new Size(Math.Min(1440,(int)(area.Width*.9)),Math.Min(900,(int)(area.Height*.87)));
        MinimumSize=new Size(720,510);
        if(qa!=null){ClientSize=new Size(1360,840);ShowInTaskbar=false;Opacity=0;}
        browser.Dock=DockStyle.Fill;
        Controls.Add(browser);Controls.Add(splash);splash.BringToFront();
        Shown+=Init;
        tick.Tick+=delegate{
            string current=audio==null?null:audio.Frame;
            if(current!=null&&!Object.ReferenceEquals(current,sent)){sent=current;browser.CoreWebView2.PostWebMessageAsString(sent);}
        };
        FormClosing+=delegate{tick.Stop();if(audio!=null)audio.Dispose();};
    }
    void Full(bool value){
        if(value==full)return;
        full=value;
        if(full){
            old=WindowState;
            var bounds=Screen.FromControl(this).Bounds;
            WindowState=FormWindowState.Normal;normal=Bounds;
            FormBorderStyle=FormBorderStyle.None;Bounds=bounds;
        }else{
            FormBorderStyle=FormBorderStyle.Sizable;Bounds=normal;WindowState=old;
        }
        browser.CoreWebView2.PostWebMessageAsString(full?"full":"normal");
    }
    async void Init(object sender,EventArgs e){
        try{
            string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SonicTide33","WebView");
            if(test!=null)data=Path.Combine(test,"profile");
            var env=await CoreWebView2Environment.CreateAsync(null,data,test==null?null:new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
            string config=Path.Combine(data,"tide.ini"),prefs="0,68,1,65,100,2,0,1";
            try{if(File.Exists(config)){string value=File.ReadAllText(config);if(Valid(value))prefs=value;}}catch(IOException){}catch(UnauthorizedAccessException){}
            await browser.EnsureCoreWebView2Async(env);
            var web=browser.CoreWebView2;
            web.Settings.AreDefaultContextMenusEnabled=false;
            web.Settings.AreDevToolsEnabled=false;
            web.Settings.AreBrowserAcceleratorKeysEnabled=false;
            web.Settings.IsStatusBarEnabled=false;
            web.Settings.IsZoomControlEnabled=false;
            web.NewWindowRequested+=(s,a)=>a.Handled=true;
            bool loaded=false;
            web.NavigationStarting+=(s,a)=>{
                if(loaded || (a.Uri!="about:blank"&&!a.Uri.StartsWith("data:text/html")))a.Cancel=true;
                else loaded=true;
            };
            web.WebMessageReceived+=(s,a)=>{
                string msg=a.TryGetWebMessageAsString();
                if(msg=="ready"){splash.Hide();browser.Focus();return;}
                if(msg.StartsWith("prefs:") && Valid(msg.Substring(6))){
                    try{File.WriteAllText(config,msg.Substring(6));}catch(IOException){}catch(UnauthorizedAccessException){}
                    return;
                }
                if(msg=="toggle"){Full(!full);return;}
                if(msg=="escape"){Full(false);return;}
                if(msg!="system" && msg!="mic" && msg!="off")return;
                if(audio!=null){audio.Dispose();audio=null;}
                sent=null;
                if(msg!="off"){audio=new Audio(msg=="mic");audio.Open();}
            };
            #if QA
            web.NavigationCompleted+=async (s,a)=>{
                if(test==null)return;
                try{
                    await Task.Delay(1300);
                    foreach(string step in File.ReadAllLines(Path.Combine(test,"steps.txt"))){
                        if(step.StartsWith("size ")){
                            string[] parts=step.Split(' ');ClientSize=new Size(int.Parse(parts[1]),int.Parse(parts[2]));
                        }else if(step.StartsWith("wait "))await Task.Delay(int.Parse(step.Substring(5)));
                        else if(step.StartsWith("shot ")){
                            using(var f=File.Create(Path.Combine(test,step.Substring(5)+".png")))await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
                        }else File.AppendAllText(Path.Combine(test,"qa.log"),await web.ExecuteScriptAsync(step)+Environment.NewLine);
                    }
                }catch(Exception ex){File.AppendAllText(Path.Combine(test,"qa.log"),ex.ToString());}
                Close();
            };
            #endif
            tick.Start();
            web.NavigateToString(Resource("index.html").Replace("/*RENDER*/",Resource("render.js")+Resource("garden.js")+Resource("effects.js")+Resource("pipeline.js")).Replace("/*APP*/",Resource("app.js")).Replace("__PREFS__",prefs));
        }catch(Exception ex){
            if(test!=null)File.WriteAllText(Path.Combine(test,"qa.log"),ex.ToString());
            else MessageBox.Show("无法启动，请检查 Edge WebView2 运行时。\n"+ex.Message,Text);
            Close();
        }
    }
    [STAThread] static void Main(string[] args){
        try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        #if QA
        Application.Run(new Tide(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test")));
        #else
        Application.Run(new Tide(null));
        #endif
    }
}
