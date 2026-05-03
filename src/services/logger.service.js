import { IncomingWebhook} from "@slack/webhook";

const webhook = process.env.SLACK_WEBHOOK
    ? new IncomingWebhook(process.env.SLACK_WEBHOOK)
    : null;

export const loggerStream = {
    write: (message) => {
        webhook?.send(
            {text: `Error en la API: ${message}`}
    ).catch((err) => {
        console.error('Error al enviar el mensaje a Slack:', err);
        })
        console.log(message);
    }
}

export const sendSlackNotification = async (message) => {
    if (webhook) {
        try {
            await webhook.send({ text: message });
        } catch (err) {
            console.error('Error enviando a Slack:', err);
        }
    }
};