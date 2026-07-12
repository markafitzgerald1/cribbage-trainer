import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./SortOrder-CEtbOzlr.js";import{n as r,t as i}from"./discardTally.test.common-CLk9F_ko.js";import{a,i as o,n as s,r as c,t as l}from"./TallyWithInstallOffer-CM1SnHod.js";var u,d,f,p,m,h,g,_,v,y,b,x,S,C,w,T;function E(){return(E=e((()=>{c(),t(),s(),r(),{expect:u,userEvent:d,waitFor:f,within:p}=__STORYBOOK_MODULE_TEST__,m={args:{analyticsChoice:{consented:!1,needsPolicyUpdateChoice:!1},isPracticeDrill:!1,onStartAutoDrill:null,onStartDrill:null,sortOrder:n.Descending,summary:i()},component:l,parameters:{layout:`centered`},tags:[`autodocs`],title:`TallyWithInstallOffer`},h=`Mozilla/5.0 (Linux; Android 14; Pixel 9a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36`,g=()=>{localStorage.removeItem(o),a()},_=()=>(g(),g),v=()=>{window.dispatchEvent(Object.assign(new Event(`beforeinstallprompt`),{prompt:()=>Promise.resolve(),userChoice:Promise.resolve({outcome:`dismissed`})}))},y=e=>p(e).queryByRole(`button`,{name:`Install`}),b=async e=>{v(),await f(()=>u(y(e)).toBeTruthy())},x=e=>f(()=>u(y(e)).toBeNull()),S={beforeEach:_,play:async({canvas:e,canvasElement:t})=>{await b(t),await d.click(e.getByRole(`button`,{name:`Not now`})),await x(t)}},C={beforeEach:_,play:async({canvasElement:e})=>{await b(e),window.dispatchEvent(new Event(`appinstalled`)),await x(e)}},w={beforeEach:()=>{let e=_();return Object.entries({getInstalledRelatedApps:()=>Promise.resolve([]),userAgent:h}).forEach(([e,t])=>{Object.defineProperty(navigator,e,{configurable:!0,value:t})}),()=>{Reflect.deleteProperty(navigator,`userAgent`),Reflect.deleteProperty(navigator,`getInstalledRelatedApps`),e()}},play:async({canvas:e})=>{await f(()=>u(e.getByRole(`region`,{name:`Install Cribbage Trainer`})).toHaveTextContent(`in the browser menu`))}},T=[`OffersInstallWhenTheBrowserAllowsIt`,`WithdrawsTheOfferOnceTheAppIsInstalled`,`ShowsMenuStepsWhenNoInstalledAppIsFound`],S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  beforeEach: startWithoutInstallState,
  play: async ({
    canvas,
    canvasElement
  }) => {
    await offerAndAwaitButton(canvasElement);
    await userEvent.click(canvas.getByRole("button", {
      name: "Not now"
    }));
    await awaitButtonGone(canvasElement);
  }
}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  beforeEach: startWithoutInstallState,
  play: async ({
    canvasElement
  }) => {
    await offerAndAwaitButton(canvasElement);
    window.dispatchEvent(new Event("appinstalled"));
    await awaitButtonGone(canvasElement);
  }
}`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    const forget = startWithoutInstallState();
    Object.entries({
      getInstalledRelatedApps: () => Promise.resolve([]),
      userAgent: ANDROID_CHROME
    }).forEach(([name, value]) => {
      Object.defineProperty(navigator, name, {
        configurable: true,
        value
      });
    });
    return () => {
      Reflect.deleteProperty(navigator, "userAgent");
      Reflect.deleteProperty(navigator, "getInstalledRelatedApps");
      forget();
    };
  },
  play: async ({
    canvas
  }) => {
    await waitFor(() => expect(canvas.getByRole("region", {
      name: "Install Cribbage Trainer"
    })).toHaveTextContent("in the browser menu"));
  }
}`,...w.parameters?.docs?.source}}}})))()}E();export{S as OffersInstallWhenTheBrowserAllowsIt,w as ShowsMenuStepsWhenNoInstalledAppIsFound,C as WithdrawsTheOfferOnceTheAppIsInstalled,T as __namedExportsOrder,m as default};