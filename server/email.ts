import { Resend } from 'resend';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  return {apiKey: connectionSettings.settings.api_key, fromEmail: connectionSettings.settings.from_email};
}

async function getUncachableResendClient() {
  const { apiKey, fromEmail } = await getCredentials();
  return {
    client: new Resend(apiKey),
    fromEmail: fromEmail
  };
}

export interface EmailNotification {
  to: string | string[];
  subject: string;
  html: string;
}

export async function sendEmail(notification: EmailNotification) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const result = await client.emails.send({
      from: fromEmail || 'MEPYD <notifications@fgjmedios.com>',
      to: Array.isArray(notification.to) ? notification.to : [notification.to],
      subject: notification.subject,
      html: notification.html,
    });

    console.log('Email sent successfully:', result);
    return result;
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
}

export const EmailTemplates = {
  waterProjectCreated: (project: any, creator: any) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 30px; background: linear-gradient(135deg, #0066cc 0%, #0052a3 100%); border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Nuevo Proyecto de Agua Creado</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px 40px;">
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Se ha creado un nuevo proyecto de agua en el sistema de monitoreo MEPYD.
                  </p>
                  
                  <div style="background-color: #f8f9fa; border-left: 4px solid #0066cc; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 15px; color: #0066cc; font-size: 18px; font-weight: 600;">Detalles del Proyecto</h2>
                    <table style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Nombre:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.name}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Proveedor:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.serviceProviderName || 'N/A'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Presupuesto Inicial:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">RD$ ${project.initialBudget ? parseFloat(project.initialBudget).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Presupuesto Actual:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">RD$ ${project.currentBudget ? parseFloat(project.currentBudget).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Estado:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.status === 'planning' ? 'Planificación' : project.status === 'active' ? 'Activo' : project.status === 'completed' ? 'Completado' : project.status || 'N/A'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Prioridad:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.priority === 'high' ? 'Alta' : project.priority === 'medium' ? 'Media' : project.priority === 'low' ? 'Baja' : project.priority || 'N/A'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Fecha Inicio:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.startDate ? new Date(project.startDate).toLocaleDateString('es-DO') : 'N/A'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Fecha Fin:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.endDate ? new Date(project.endDate).toLocaleDateString('es-DO') : 'N/A'}</td>
                      </tr>
                    </table>
                  </div>

                  ${project.description ? `
                  <div style="margin: 20px 0;">
                    <h3 style="margin: 0 0 10px; color: #333333; font-size: 16px; font-weight: 600;">Descripción:</h3>
                    <p style="margin: 0; color: #666666; font-size: 14px; line-height: 1.6;">${project.description}</p>
                  </div>
                  ` : ''}

                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px;">
                      Este proyecto fue creado por <strong>${creator?.name || 'Usuario del sistema'}</strong> el ${new Date().toLocaleDateString('es-DO')} a las ${new Date().toLocaleTimeString('es-DO')}.
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px 40px; text-align: center;">
                  <p style="margin: 0; color: #999999; font-size: 12px;">
                    Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD<br>
                    República Dominicana
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `,

  waterProjectUpdated: (project: any, editor: any, changes: string[]) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 30px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Proyecto de Agua Actualizado</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px 40px;">
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Se han realizado cambios en el proyecto <strong>${project.name}</strong>.
                  </p>
                  
                  <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 15px; color: #d97706; font-size: 18px; font-weight: 600;">Campos Modificados</h2>
                    <ul style="margin: 0; padding-left: 20px; color: #78350f;">
                      ${changes.map(change => `<li style="margin: 5px 0; font-size: 14px;">${change}</li>`).join('')}
                    </ul>
                  </div>

                  <div style="background-color: #f8f9fa; border-left: 4px solid #0066cc; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 15px; color: #0066cc; font-size: 18px; font-weight: 600;">Estado Actual del Proyecto</h2>
                    <table style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Nombre:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.name}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Presupuesto Inicial:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">RD$ ${project.initialBudget ? parseFloat(project.initialBudget).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Presupuesto Actual:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">RD$ ${project.currentBudget ? parseFloat(project.currentBudget).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Gastos Totales:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">RD$ ${project.totalExpenses ? parseFloat(project.totalExpenses).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Estado:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.status === 'planning' ? 'Planificación' : project.status === 'active' ? 'Activo' : project.status === 'completed' ? 'Completado' : project.status || 'N/A'}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666666; font-size: 14px; font-weight: 600;">Prioridad:</td>
                        <td style="padding: 8px 0; color: #333333; font-size: 14px;">${project.priority === 'high' ? 'Alta' : project.priority === 'medium' ? 'Media' : project.priority === 'low' ? 'Baja' : project.priority || 'N/A'}</td>
                      </tr>
                    </table>
                  </div>

                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px;">
                      Cambios realizados por <strong>${editor?.name || 'Usuario del sistema'}</strong> el ${new Date().toLocaleDateString('es-DO')} a las ${new Date().toLocaleTimeString('es-DO')}.
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px 40px; text-align: center;">
                  <p style="margin: 0; color: #999999; font-size: 12px;">
                    Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD<br>
                    República Dominicana
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `,

  formCreated: (form: any, creator: any) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 30px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Nuevo Formulario Creado</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px 40px;">
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Se ha creado un nuevo formulario en el sistema.
                  </p>
                  
                  <div style="background-color: #d1fae5; border-left: 4px solid #10b981; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 15px; color: #059669; font-size: 18px; font-weight: 600;">Detalles del Formulario</h2>
                    <table style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td style="padding: 8px 0; color: #065f46; font-size: 14px; font-weight: 600;">Nombre:</td>
                        <td style="padding: 8px 0; color: #064e3b; font-size: 14px;">${form.name}</td>
                      </tr>
                      ${form.description ? `
                      <tr>
                        <td style="padding: 8px 0; color: #065f46; font-size: 14px; font-weight: 600;">Descripción:</td>
                        <td style="padding: 8px 0; color: #064e3b; font-size: 14px;">${form.description}</td>
                      </tr>
                      ` : ''}
                      <tr>
                        <td style="padding: 8px 0; color: #065f46; font-size: 14px; font-weight: 600;">Campos:</td>
                        <td style="padding: 8px 0; color: #064e3b; font-size: 14px;">${form.fields?.length || 0} campos</td>
                      </tr>
                    </table>
                  </div>

                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px;">
                      Formulario creado por <strong>${creator?.name || 'Usuario del sistema'}</strong> el ${new Date().toLocaleDateString('es-DO')} a las ${new Date().toLocaleTimeString('es-DO')}.
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px 40px; text-align: center;">
                  <p style="margin: 0; color: #999999; font-size: 12px;">
                    Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD<br>
                    República Dominicana
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `,

  formSubmitted: (form: any, submission: any, submitter: any) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 30px; background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Nuevo Envío de Formulario</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px 40px;">
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Se ha recibido un nuevo envío para el formulario <strong>${form.name}</strong>.
                  </p>
                  
                  <div style="background-color: #ede9fe; border-left: 4px solid #8b5cf6; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 15px; color: #7c3aed; font-size: 18px; font-weight: 600;">Datos Enviados</h2>
                    <table style="width: 100%; border-collapse: collapse;">
                      ${Object.entries(submission.data || {}).map(([key, value]) => `
                        <tr>
                          <td style="padding: 8px 0; color: #5b21b6; font-size: 14px; font-weight: 600; vertical-align: top;">${key}:</td>
                          <td style="padding: 8px 0; color: #4c1d95; font-size: 14px; word-break: break-word;">${typeof value === 'object' ? JSON.stringify(value) : value}</td>
                        </tr>
                      `).join('')}
                    </table>
                  </div>

                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px;">
                      Enviado ${submitter ? `por <strong>${submitter.name}</strong>` : ''} el ${new Date().toLocaleDateString('es-DO')} a las ${new Date().toLocaleTimeString('es-DO')}.
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px 40px; text-align: center;">
                  <p style="margin: 0; color: #999999; font-size: 12px;">
                    Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD<br>
                    República Dominicana
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `,

  userCreated: (user: any, serviceProvider: any, creator: any) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 30px; background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%); border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Nueva Cuenta Creada</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px 40px;">
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Bienvenido al Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD.
                  </p>
                  
                  <div style="background-color: #cffafe; border-left: 4px solid #06b6d4; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 15px; color: #0891b2; font-size: 18px; font-weight: 600;">Datos de tu Cuenta</h2>
                    <table style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td style="padding: 8px 0; color: #0e7490; font-size: 14px; font-weight: 600;">Nombre:</td>
                        <td style="padding: 8px 0; color: #164e63; font-size: 14px;">${user.name}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #0e7490; font-size: 14px; font-weight: 600;">Email:</td>
                        <td style="padding: 8px 0; color: #164e63; font-size: 14px;">${user.email}</td>
                      </tr>
                      ${user.role ? `
                      <tr>
                        <td style="padding: 8px 0; color: #0e7490; font-size: 14px; font-weight: 600;">Rol:</td>
                        <td style="padding: 8px 0; color: #164e63; font-size: 14px;">${user.role}</td>
                      </tr>
                      ` : ''}
                      ${serviceProvider ? `
                      <tr>
                        <td style="padding: 8px 0; color: #0e7490; font-size: 14px; font-weight: 600;">Proveedor:</td>
                        <td style="padding: 8px 0; color: #164e63; font-size: 14px;">${serviceProvider.name}</td>
                      </tr>
                      ` : ''}
                    </table>
                  </div>

                  <div style="background-color: #fef3c7; border: 1px solid #fbbf24; padding: 15px; margin: 20px 0; border-radius: 4px;">
                    <p style="margin: 0; color: #92400e; font-size: 14px; line-height: 1.5;">
                      <strong>⚠️ Importante:</strong> Tu contraseña temporal ha sido configurada. Por seguridad, te recomendamos cambiarla en tu primer inicio de sesión.
                    </p>
                  </div>

                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px;">
                      Cuenta creada ${creator ? `por <strong>${creator.name}</strong>` : ''} el ${new Date().toLocaleDateString('es-DO')} a las ${new Date().toLocaleTimeString('es-DO')}.
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px 40px; text-align: center;">
                  <p style="margin: 0; color: #999999; font-size: 12px;">
                    Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD<br>
                    República Dominicana
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `,

  userCredentials: (username: string, password: string, serviceProviders: string[], userInfo?: any) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 30px; background: linear-gradient(135deg, #0066cc 0%, #0052a3 100%); border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">🔑 Credenciales de Acceso</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px 40px;">
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Hola <strong>${userInfo?.firstName || 'Usuario'}</strong>,
                  </p>
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Se ha creado tu cuenta en el Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD. A continuación encontrarás tus credenciales de acceso:
                  </p>
                  
                  <div style="background-color: #e0f2fe; border-left: 4px solid #0066cc; padding: 25px; margin: 25px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 20px; color: #0066cc; font-size: 18px; font-weight: 600;">🔐 Tus Credenciales</h2>
                    <table style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td style="padding: 12px 0; color: #0c4a6e; font-size: 14px; font-weight: 600; width: 40%;">Usuario:</td>
                        <td style="padding: 12px 15px; color: #ffffff; font-size: 16px; font-weight: 700; background-color: #0066cc; border-radius: 4px; font-family: 'Courier New', monospace;">${username}</td>
                      </tr>
                      <tr>
                        <td style="padding: 12px 0; color: #0c4a6e; font-size: 14px; font-weight: 600;">Contraseña:</td>
                        <td style="padding: 12px 15px; color: #ffffff; font-size: 16px; font-weight: 700; background-color: #dc2626; border-radius: 4px; font-family: 'Courier New', monospace;">${password}</td>
                      </tr>
                    </table>
                  </div>

                  ${serviceProviders && serviceProviders.length > 0 ? `
                  <div style="background-color: #f0f9ff; border: 1px solid #0ea5e9; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h3 style="margin: 0 0 10px; color: #0369a1; font-size: 16px; font-weight: 600;">📋 Prestadoras Asignadas:</h3>
                    <ul style="margin: 5px 0; padding-left: 20px; color: #075985;">
                      ${serviceProviders.map(sp => `<li style="margin: 5px 0; font-size: 14px;">${sp.toUpperCase()}</li>`).join('')}
                    </ul>
                  </div>
                  ` : ''}

                  <div style="background-color: #fef3c7; border: 1px solid #fbbf24; padding: 20px; margin: 25px 0; border-radius: 4px;">
                    <p style="margin: 0 0 10px; color: #92400e; font-size: 14px; line-height: 1.6;">
                      <strong>⚠️ Importante - Seguridad de tu Cuenta:</strong>
                    </p>
                    <ul style="margin: 0; padding-left: 20px; color: #92400e; font-size: 14px; line-height: 1.6;">
                      <li>Esta es tu contraseña temporal inicial</li>
                      <li>Por seguridad, te recomendamos cambiarla en tu primer inicio de sesión</li>
                      <li>No compartas estas credenciales con nadie</li>
                      <li>Guarda esta información en un lugar seguro</li>
                    </ul>
                  </div>

                  <div style="margin-top: 30px; text-align: center;">
                    <a href="${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : '#'}" style="display: inline-block; padding: 12px 30px; background-color: #0066cc; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px;">
                      🚀 Acceder al Sistema
                    </a>
                  </div>

                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px; text-align: center;">
                      Cuenta creada el ${new Date().toLocaleDateString('es-DO')} a las ${new Date().toLocaleTimeString('es-DO')}
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px 40px; text-align: center;">
                  <p style="margin: 0; color: #999999; font-size: 12px;">
                    Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD<br>
                    República Dominicana
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `,

  mentionNotification: (userName: string, mentionedBy: string, projectName: string, messagePreview: string, messageType: string) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr>
                <td style="padding: 40px 40px 30px; background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%); border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">📢 Te mencionaron en un mensaje</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px 40px;">
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    Hola <strong>${userName}</strong>,
                  </p>
                  <p style="margin: 0 0 20px; color: #333333; font-size: 16px; line-height: 1.5;">
                    <strong>${mentionedBy}</strong> te ha mencionado en un ${messageType} en el proyecto <strong>${projectName}</strong>.
                  </p>
                  
                  <div style="background-color: #f3e8ff; border-left: 4px solid #8b5cf6; padding: 20px; margin: 20px 0; border-radius: 4px;">
                    <h2 style="margin: 0 0 15px; color: #6d28d9; font-size: 18px; font-weight: 600;">Vista previa del mensaje</h2>
                    <p style="margin: 0; color: #5b21b6; font-size: 14px; line-height: 1.6; font-style: italic;">
                      "${messagePreview}"
                    </p>
                  </div>

                  <div style="margin-top: 30px; text-align: center;">
                    <a href="${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : '#'}" style="display: inline-block; padding: 12px 30px; background-color: #8b5cf6; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px;">
                      💬 Ver mensaje completo
                    </a>
                  </div>

                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px; text-align: center;">
                      Mensaje enviado el ${new Date().toLocaleDateString('es-DO')} a las ${new Date().toLocaleTimeString('es-DO')}
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px 40px; text-align: center;">
                  <p style="margin: 0; color: #999999; font-size: 12px;">
                    Sistema de Monitoreo Digital de Proyectos de Agua - MEPYD<br>
                    República Dominicana
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `
};
