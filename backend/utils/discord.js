const axios = require('axios');

const postToDiscord = async (webhookUrl, eventData) => {
  try {
    if (!webhookUrl) return;

    const embed = {
      embeds: [{
        title: `📢 New Event: ${eventData.name}`,
        description: eventData.description?.substring(0, 500) || '',
        color: 0x5865F2,
        fields: [
          { name: '📅 Date', value: new Date(eventData.startDate).toLocaleDateString(), inline: true },
          { name: '📍 Venue', value: eventData.venue || 'TBD', inline: true },
          { name: '💰 Fee', value: eventData.fee > 0 ? `₹${eventData.fee}` : 'Free', inline: true }
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'Felicity - Campus Event Platform' }
      }]
    };

    await axios.post(webhookUrl, embed);
    console.log('Discord webhook sent');
  } catch (error) {
    console.error('Discord webhook error:', error.message);
  }
};

module.exports = { postToDiscord };
