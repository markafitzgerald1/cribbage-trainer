import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./InstallBanner-Cl5qzRpT.js";var r,i,a,o,s,c,l;function u(){return(u=e((()=>{t(),{expect:r,userEvent:i,waitFor:a,within:o}=__STORYBOOK_MODULE_TEST__,s={component:n,parameters:{layout:`fullscreen`},tags:[`autodocs`],title:`InstallBanner`},c={play:async({canvasElement:e})=>{let t=o(e),n=Object.assign(new Event(`beforeinstallprompt`),{prompt:()=>Promise.resolve(),userChoice:Promise.resolve({outcome:`dismissed`})});window.dispatchEvent(n),await a(()=>r(t.getByRole(`button`,{name:`Install`})).toBeTruthy()),await i.click(t.getByRole(`button`,{name:`Not now`})),await a(()=>r(t.queryByRole(`button`,{name:`Install`})).toBeNull())}},l=[`OffersInstallWhenTheBrowserAllowsIt`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    const event = Object.assign(new Event("beforeinstallprompt"), {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({
        outcome: "dismissed" as const
      })
    });
    window.dispatchEvent(event);
    await waitFor(() => expect(canvas.getByRole("button", {
      name: "Install"
    })).toBeTruthy());
    await userEvent.click(canvas.getByRole("button", {
      name: "Not now"
    }));
    await waitFor(() => expect(canvas.queryByRole("button", {
      name: "Install"
    })).toBeNull());
  }
}`,...c.parameters?.docs?.source}}}})))()}u();export{c as OffersInstallWhenTheBrowserAllowsIt,l as __namedExportsOrder,s as default};