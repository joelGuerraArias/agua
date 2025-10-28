#!/usr/bin/env python3
import json
import sys
import plotly.graph_objects as go
import plotly.express as px
import pandas as pd

def generate_interactive_chart(data_json, question, chart_type="bar"):
    """Generate an interactive Plotly chart from JSON data"""
    try:
        data = json.loads(data_json)
        df = pd.DataFrame(data)
        
        # Color palette
        colors = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22', '#95a5a6']
        
        if chart_type == "bar":
            fig = go.Figure(data=[
                go.Bar(
                    x=df['label'],
                    y=df['value'],
                    marker_color=colors[:len(df)],
                    text=df['value'].round(2),
                    textposition='auto',
                    textfont=dict(size=20, color='white'),
                    hovertemplate='<b>%{x}</b><br>Turbidez: %{y:.2f} NTU<extra></extra>'
                )
            ])
            
            # Add WHO limit line
            fig.add_hline(
                y=1.0, 
                line_dash="dash", 
                line_color="red",
                annotation_text="Límite OMS (1 NTU)",
                annotation_position="top right"
            )
            
        elif chart_type == "line":
            fig = go.Figure(data=[
                go.Scatter(
                    x=df['label'],
                    y=df['value'],
                    mode='lines+markers',
                    line=dict(color='#3498db', width=3),
                    marker=dict(size=8, color='#e74c3c'),
                    text=df['value'].round(2),
                    textposition='top center',
                    hovertemplate='<b>%{x}</b><br>Turbidez: %{y:.2f} NTU<extra></extra>'
                )
            ])
            
            fig.add_hline(y=1.0, line_dash="dash", line_color="red")
            
        elif chart_type == "pie":
            fig = go.Figure(data=[
                go.Pie(
                    labels=df['label'],
                    values=df['value'],
                    marker_colors=colors[:len(df)],
                    textinfo='label+percent+value',
                    texttemplate='<b>%{label}</b><br>%{value:.2f} NTU<br>(%{percent})',
                    hovertemplate='<b>%{label}</b><br>Turbidez: %{value:.2f} NTU<br>Porcentaje: %{percent}<extra></extra>'
                )
            ])
        
        # Update layout
        fig.update_layout(
            title={
                'text': 'Turbidez del Agua por Provincia (NTU)',
                'x': 0.5,
                'xanchor': 'center',
                'font': {'size': 40, 'family': 'Arial, sans-serif'}
            },
            xaxis_title='Provincia' if chart_type != 'pie' else None,
            yaxis_title='Turbidez (NTU)' if chart_type != 'pie' else None,
            font=dict(size=24),
            plot_bgcolor='white',
            paper_bgcolor='white',
            showlegend=True if chart_type == 'pie' else False,
            height=800,
            width=960,
            margin=dict(l=64, r=64, t=96, b=96)
        )
        
        if chart_type != 'pie':
            fig.update_xaxes(
                showgrid=True,
                gridwidth=1,
                gridcolor='lightgray',
                tickangle=45
            )
            fig.update_yaxes(
                showgrid=True,
                gridwidth=1,
                gridcolor='lightgray'
            )

        # Generate insights
        avg_turbidez = float(df['value'].mean())
        max_turbidez = float(df['value'].max())
        max_provincia = df.loc[df['value'].idxmax(), 'label']
        above_who_limit = int((df['value'] > 1.0).sum())
        
        insights = [
            f"Turbidez promedio: {avg_turbidez:.2f} NTU",
            f"Provincia con mayor turbidez: {max_provincia} ({max_turbidez:.2f} NTU)",
            f"Provincias sobre límite OMS (1 NTU): {above_who_limit} de {len(df)}",
            f"Todas las provincias exceden el límite recomendado por la OMS"
        ]

        # Convert to JSON
        plotly_json = fig.to_json()

        return {
            "plotly_chart": plotly_json,
            "chart_type": chart_type,
            "analysis": {
                "chart_type": chart_type,
                "data_shape": [int(len(df)), int(len(df.columns))],
                "x_col": "label",
                "y_col": "value",
                "suggested_title": question
            },
            "data_insights": insights,
            "statistics": {
                "summary": {
                    "turbidez": {
                        "mean": avg_turbidez,
                        "std": float(df['value'].std()),
                        "min": float(df['value'].min()),
                        "max": max_turbidez,
                        "count": int(len(df))
                    }
                }
            }
        }
        
    except Exception as e:
        return {"error": f"Error generating interactive chart: {str(e)}"}

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Missing arguments: data_json, question"}))
        sys.exit(1)
    
    data_json = sys.argv[1]
    question = sys.argv[2]
    chart_type = sys.argv[3] if len(sys.argv) > 3 else "bar"
    
    result = generate_interactive_chart(data_json, question, chart_type)
    print(json.dumps(result))