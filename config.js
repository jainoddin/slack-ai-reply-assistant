const CONFIG = {
  USER_NAME: 'jainoddin',
  SELECTORS: {
    // Slack heavily uses data-qa attributes which are more stable than CSS classes
    MESSAGES_CONTAINER: '[data-qa="message"], .c-message_kit__background, .c-message__row',
    MESSAGE_TEXT: '[data-qa="message_content"], .c-message_kit__blocks, .c-message__body', 
    SENDER_NAME: '[data-qa="message_sender"], .c-message__sender_link',
    MESSAGE_INPUT: '.ql-editor',
    CHAT_TITLE: '[data-qa="channel_name"], .p-view_header__title'
  },
  API: {
    GROQ_MODEL: 'llama-3.1-8b-instant'
  }
};
