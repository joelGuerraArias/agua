import matplotlib.pyplot as plt
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
import seaborn as sns
import numpy as np
import json
import base64
import io
import os
from typing import Dict, List, Any, Optional

class ChartGenerator:
    def __init__(self):
        # Configure matplotlib for headless operation
        plt.switch_backend('Agg')
        plt.style.use('default')
        
        # Set up seaborn style
        sns.set_palette("husl")
        
    def analyze_data_for_chart(self, data: List[Dict], question: str) -> Dict[str, Any]:
        """
        Analyze data and question to determine the best chart type and configuration
        """
        if not data:
            return {"error": "No data provided"}
        
        try:
            df = pd.DataFrame(data)
            question_lower = question.lower()
            
            # Determine chart type based on question keywords
            chart_type = "bar"
            if any(word in question_lower for word in ["trend", "time", "temporal", "evol", "cambio", "línea", "linea"]):
                chart_type = "line"
            elif any(word in question_lower for word in ["distribu", "proporc", "porcentaje", "%", "circular", "pastel"]):
                chart_type = "pie"
            elif any(word in question_lower for word in ["scatter", "correlac", "relac", "dispersión", "dispersion"]):
                chart_type = "scatter"
            elif any(word in question_lower for word in ["histogram", "frecuenc", "densidad"]):
                chart_type = "histogram"
            elif any(word in question_lower for word in ["heatmap", "calor", "correlación", "matriz"]):
                chart_type = "heatmap"
            elif any(word in question_lower for word in ["box", "violin", "outlier", "distribución"]):
                chart_type = "box"
        
            # Find numeric and categorical columns
            numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
            categorical_cols = df.select_dtypes(include=['object', 'string']).columns.tolist()
            
            # Convert string numbers to numeric if possible
            for col in categorical_cols:
                try:
                    df[col] = pd.to_numeric(df[col], errors='ignore')
                    if df[col].dtype in ['int64', 'float64']:
                        numeric_cols.append(col)
                        categorical_cols.remove(col)
                except:
                    pass

            # Determine best columns for visualization
            x_col = None
            y_col = None
            
            if len(categorical_cols) > 0 and len(numeric_cols) > 0:
                x_col = categorical_cols[0]
                y_col = numeric_cols[0]
            elif len(numeric_cols) >= 2:
                x_col = numeric_cols[0]
                y_col = numeric_cols[1]
            elif len(categorical_cols) >= 2:
                x_col = categorical_cols[0]
                y_col = categorical_cols[1]
                
            return {
                "chart_type": chart_type,
                "x_col": x_col,
                "y_col": y_col,
                "numeric_cols": numeric_cols,
                "categorical_cols": categorical_cols,
                "data_shape": df.shape,
                "suggested_title": f"Análisis de {question}"
            }
        except Exception as e:
            return {"error": f"Error analyzing data: {str(e)}"}
                if df[col].dtype in ['int64', 'float64']:
                    numeric_cols.append(col)
                    categorical_cols.remove(col)
            except:
                pass
        
        return {
            "chart_type": chart_type,
            "numeric_cols": numeric_cols,
            "categorical_cols": categorical_cols,
            "data_shape": df.shape,
            "columns": df.columns.tolist()
        }
    
    def generate_matplotlib_chart(self, data: List[Dict], chart_type: str, 
                                title: str, x_col: str = None, y_col: str = None) -> str:
        """
        Generate a chart using matplotlib and return base64 encoded image
        """
        df = pd.DataFrame(data)
        
        # Create figure
        plt.figure(figsize=(10, 6))
        
        try:
            if chart_type == "bar":
                if x_col and y_col:
                    plt.bar(df[x_col], df[y_col])
                    plt.xlabel(x_col)
                    plt.ylabel(y_col)
                else:
                    # Auto-select columns
                    numeric_cols = df.select_dtypes(include=[np.number]).columns
                    categorical_cols = df.select_dtypes(include=['object']).columns
                    
                    if len(categorical_cols) > 0 and len(numeric_cols) > 0:
                        x_col = categorical_cols[0]
                        y_col = numeric_cols[0]
                        
                        # Convert string numbers to numeric
                        try:
                            df[y_col] = pd.to_numeric(df[y_col], errors='coerce')
                        except:
                            pass
                        
                        plt.bar(df[x_col], df[y_col])
                        plt.xlabel(x_col.replace('_', ' ').title())
                        plt.ylabel(y_col.replace('_', ' ').title())
                    
            elif chart_type == "line":
                if x_col and y_col:
                    plt.plot(df[x_col], df[y_col], marker='o')
                    plt.xlabel(x_col)
                    plt.ylabel(y_col)
                else:
                    numeric_cols = df.select_dtypes(include=[np.number]).columns
                    if len(numeric_cols) >= 2:
                        plt.plot(df[numeric_cols[0]], df[numeric_cols[1]], marker='o')
                        plt.xlabel(numeric_cols[0].replace('_', ' ').title())
                        plt.ylabel(numeric_cols[1].replace('_', ' ').title())
            
            elif chart_type == "pie":
                if x_col and y_col:
                    plt.pie(df[y_col], labels=df[x_col], autopct='%1.1f%%')
                else:
                    categorical_cols = df.select_dtypes(include=['object']).columns
                    numeric_cols = df.select_dtypes(include=[np.number]).columns
                    
                    if len(categorical_cols) > 0 and len(numeric_cols) > 0:
                        x_col = categorical_cols[0]
                        y_col = numeric_cols[0]
                        
                        try:
                            df[y_col] = pd.to_numeric(df[y_col], errors='coerce')
                        except:
                            pass
                        
                        plt.pie(df[y_col], labels=df[x_col], autopct='%1.1f%%')
            
            elif chart_type == "scatter":
                numeric_cols = df.select_dtypes(include=[np.number]).columns
                if len(numeric_cols) >= 2:
                    plt.scatter(df[numeric_cols[0]], df[numeric_cols[1]])
                    plt.xlabel(numeric_cols[0].replace('_', ' ').title())
                    plt.ylabel(numeric_cols[1].replace('_', ' ').title())
            
            elif chart_type == "histogram":
                numeric_cols = df.select_dtypes(include=[np.number]).columns
                if len(numeric_cols) > 0:
                    plt.hist(df[numeric_cols[0]], bins=20, alpha=0.7)
                    plt.xlabel(numeric_cols[0].replace('_', ' ').title())
                    plt.ylabel('Frecuencia')
            
            plt.title(title)
            plt.tight_layout()
            
            # Convert to base64
            img_buffer = io.BytesIO()
            plt.savefig(img_buffer, format='png', dpi=150, bbox_inches='tight')
            img_buffer.seek(0)
            img_base64 = base64.b64encode(img_buffer.getvalue()).decode()
            plt.close()
            
            return img_base64
            
        except Exception as e:
            plt.close()
            raise Exception(f"Error generating chart: {str(e)}")
    
    def generate_plotly_chart(self, data: List[Dict], chart_type: str, 
                            title: str, x_col: str = None, y_col: str = None) -> Dict:
        """
        Generate an interactive chart using Plotly and return JSON
        """
        df = pd.DataFrame(data)
        
        try:
            if chart_type == "bar":
                if x_col and y_col:
                    fig = px.bar(df, x=x_col, y=y_col, title=title)
                else:
                    numeric_cols = df.select_dtypes(include=[np.number]).columns
                    categorical_cols = df.select_dtypes(include=['object']).columns
                    
                    if len(categorical_cols) > 0 and len(numeric_cols) > 0:
                        # Convert string numbers to numeric
                        y_col = numeric_cols[0]
                        x_col = categorical_cols[0]
                        
                        try:
                            df[y_col] = pd.to_numeric(df[y_col], errors='coerce')
                        except:
                            pass
                        
                        fig = px.bar(df, x=x_col, y=y_col, title=title)
            
            elif chart_type == "line":
                if x_col and y_col:
                    fig = px.line(df, x=x_col, y=y_col, title=title, markers=True)
                else:
                    numeric_cols = df.select_dtypes(include=[np.number]).columns
                    if len(numeric_cols) >= 2:
                        fig = px.line(df, x=numeric_cols[0], y=numeric_cols[1], title=title, markers=True)
            
            elif chart_type == "pie":
                if x_col and y_col:
                    fig = px.pie(df, values=y_col, names=x_col, title=title)
                else:
                    categorical_cols = df.select_dtypes(include=['object']).columns
                    numeric_cols = df.select_dtypes(include=[np.number]).columns
                    
                    if len(categorical_cols) > 0 and len(numeric_cols) > 0:
                        y_col = numeric_cols[0]
                        x_col = categorical_cols[0]
                        
                        try:
                            df[y_col] = pd.to_numeric(df[y_col], errors='coerce')
                        except:
                            pass
                        
                        fig = px.pie(df, values=y_col, names=x_col, title=title)
            
            elif chart_type == "scatter":
                numeric_cols = df.select_dtypes(include=[np.number]).columns
                if len(numeric_cols) >= 2:
                    fig = px.scatter(df, x=numeric_cols[0], y=numeric_cols[1], title=title)
            
            elif chart_type == "histogram":
                numeric_cols = df.select_dtypes(include=[np.number]).columns
                if len(numeric_cols) > 0:
                    fig = px.histogram(df, x=numeric_cols[0], title=title)
            
            # Update layout for better appearance
            fig.update_layout(
                font=dict(size=12),
                plot_bgcolor='rgba(0,0,0,0)',
                paper_bgcolor='rgba(0,0,0,0)',
            )
            
            return fig.to_dict()
            
        except Exception as e:
            raise Exception(f"Error generating Plotly chart: {str(e)}")
    
    def suggest_chart_types(self, data: List[Dict], question: str) -> List[Dict]:
        """
        Suggest appropriate chart types based on data and question
        """
        analysis = self.analyze_data_for_chart(data, question)
        
        suggestions = []
        
        # Add primary suggestion
        suggestions.append({
            "type": analysis["chart_type"],
            "confidence": "high",
            "reason": f"Best match for question type and data structure"
        })
        
        # Add alternative suggestions
        if len(analysis["numeric_cols"]) >= 2:
            suggestions.append({
                "type": "scatter",
                "confidence": "medium", 
                "reason": "Multiple numeric columns available for correlation analysis"
            })
        
        if len(analysis["categorical_cols"]) > 0 and len(analysis["numeric_cols"]) > 0:
            suggestions.append({
                "type": "bar",
                "confidence": "medium",
                "reason": "Categorical and numeric data suitable for comparison"
            })
        
        return suggestions