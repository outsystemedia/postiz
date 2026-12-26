'use client';

import { withContinueProvider } from '../with-continue-provider';

interface FacebookItem {
  id: string;
  username: string;
  name: string;
  disabledReason?: 'not_granted';
  picture: {
    data: {
      url: string;
    };
  };
}

export const FacebookContinue = withContinueProvider<FacebookItem, string>({
  endpoint: 'pages',
  swrKey: 'load-facebook-pages',
  titleKey: 'select_page',
  titleDefault: 'Select Page:',
  guidanceMessages: [
    {
      key: 'designerpro_facebook_page_visibility',
      text: 'Only Pages assigned to the Facebook profile used for this login, with permission to create content or full control, appear here.',
    },
    {
      key: 'designerpro_meta_page_access_steps',
      text: 'Missing a Page? In Meta Business Suite, go to Settings → Users → People → your profile → Assigned assets → Page. Enable content creation or full control, then restart this connection.',
    },
    {
      key: 'designerpro_meta_no_business_selection',
      text: 'DesignerPRO does not choose a Business Portfolio. Meta returns the assets available to this Facebook profile.',
    },
  ],
  guidanceLinks: [
    {
      key: 'designerpro_open_meta_assigned_assets',
      text: 'Open People and assigned assets in Meta',
      href: 'https://business.facebook.com/latest/settings/business_users',
    },
    {
      key: 'designerpro_open_meta_pages',
      text: 'Open Facebook Pages in Meta',
      href: 'https://business.facebook.com/latest/settings/pages',
    },
  ],
  titleMultipleKey: 'select_pages',
  titleMultipleDefault: 'Select Page(s):',
  emptyStateMessages: [
    {
      key: 'designerpro_no_eligible_facebook_pages',
      text: 'No eligible Facebook Page was found for this profile.',
    },
    {
      key: 'designerpro_fix_meta_access_and_restart',
      text: 'Correct the access in Meta, close this window, and start the connection again.',
    },
  ],
  getDisabledMessage: (item) =>
    item.disabledReason === 'not_granted'
      ? {
          caption: {
            key: 'not_selectable_page_not_granted_to_postiz',
            text: 'Not selectable: page not granted to DesignerPRO',
          },
          tooltip: {
            key: 'you_did_not_grant_postiz_access_to_this_page',
            text: 'You did not grant DesignerPRO access to this Page in the Facebook dialog.\nReconnect the channel, click Edit settings on the Facebook screen, choose to opt in to current Pages only, and tick this Page together with your other connected Pages.',
          },
        }
      : undefined,
  multiple: true,
  getItemId: (item) => item.id,
  getSelectionValue: (item) => item.id,
  transformSaveData: (selection) => ({ page: selection }),
  isSelected: (item, selection) => selection === item.id,
  renderItem: (item) => (
    <>
      <div>
        <img className="w-full" src={item.picture.data.url} alt="profile" />
      </div>
      <div>{item.name}</div>
      {/* DesignerPRO: the Page ID lets Meta App Review match the Page picked
          here with the Page the post is published to */}
      <div className="text-[12px] opacity-70 break-all">ID {item.id}</div>
    </>
  ),
});
